// Wyonolux newsletter signup: saves the email as a Resend contact in the newsletter segment.
// Needs two environment variables in Netlify (Site configuration > Environment variables):
//   RESEND_API_KEY     a FULL-ACCESS Resend API key (sending-only keys can't add contacts)
//   RESEND_SEGMENT_ID  the "Wyonolux Newsletter" segment id
// No npm packages needed: it talks to the Resend API directly.

const API = 'https://api.resend.com';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SORRY = "We couldn't sign you up just now. Please try again in a minute.";

const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

async function resend(method, path, key, body) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export default async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false, message: 'Method not allowed.' });

  let body;
  try {
    body = await req.json();
  } catch {
    return reply(400, { ok: false, message: SORRY });
  }

  // Bots fill the hidden "company" field: pretend it worked and save nothing.
  if (body.company) return reply(200, { ok: true });

  const email = String(body.email || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) {
    return reply(422, { ok: false, message: 'Please enter a valid email address.' });
  }

  const key = process.env.RESEND_API_KEY;
  const segmentId = process.env.RESEND_SEGMENT_ID;
  if (!key || !segmentId) {
    console.error('subscribe: RESEND_API_KEY or RESEND_SEGMENT_ID is not set');
    return reply(500, { ok: false, message: "Signups aren't open just yet. Please try again soon." });
  }

  // New subscriber: create the contact straight into the newsletter segment.
  const created = await resend('POST', '/contacts', key, { email, unsubscribed: false, segments: [{ id: segmentId }] });
  if (created.ok) return reply(200, { ok: true });

  // Already a contact (signed up before): re-subscribe and make sure they're in the segment.
  const existing = await resend('GET', `/contacts/${encodeURIComponent(email).replace(/%40/g, "@")}`, key);
  if (!existing.ok || !existing.data.id) {
    console.error('subscribe: create failed', created.status, created.data, existing.status, existing.data);
    return reply(502, { ok: false, message: SORRY });
  }
  const updated = await resend('PATCH', `/contacts/${encodeURIComponent(email).replace(/%40/g, "@")}`, key, { unsubscribed: false });
  if (!updated.ok) console.error('subscribe: update failed', updated.status, updated.data);
  const added = await resend('POST', `/contacts/${existing.data.id}/segments/${segmentId}`, key);
  if (!added.ok) console.error('subscribe: segment add failed (may already be in it)', added.status, added.data);
  return reply(200, { ok: true });
};

export const config = { path: '/api/subscribe' };
