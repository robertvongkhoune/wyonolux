// Wyonolux contact + advertising forms: emails each message through Resend.
//   Contact page   -> support@wyonolux.com
//   Advertise page -> Marketing@Wyonolux.com (kind: "advertise")
// Uses the same RESEND_API_KEY as the newsletter signup. The sender address is on the
// verified news.wyonolux.com domain; "Reply" in your inbox goes straight to the visitor.
// No npm packages needed: it talks to the Resend API directly.

const API = 'https://api.resend.com/emails';
const TO = 'support@wyonolux.com';
const TO_ADS = 'Marketing@Wyonolux.com';
const INTERESTS = ['Display ads', 'Sponsored article', 'Newsletter sponsorship', 'Something else'];
const BUDGETS = ['Not sure yet', 'Under $500', '$500 – $2,000', '$2,000 – $5,000', '$5,000+'];
const FROM = 'Wyonolux Contact Form <contact@news.wyonolux.com>';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOPICS = ['General question', 'Story tip or correction', 'Advertising & partnerships', 'Privacy request', 'Website problem'];
const SORRY = "We couldn't send your message just now. Please try again in a minute, or email support@wyonolux.com.";

const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// one line, no control characters: safe for a subject line or a header
const oneLine = (s, max) => String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export default async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false, message: 'Method not allowed.' });

  let body;
  try {
    body = await req.json();
  } catch {
    return reply(400, { ok: false, message: SORRY });
  }

  // Bots fill the hidden "company" field: pretend it worked and send nothing.
  if (body.company) return reply(200, { ok: true });

  const ads = body.kind === 'advertise';
  const name = oneLine(body.name, 100);
  const org = oneLine(body.org, 120);
  const website = oneLine(body.website, 200);
  const interest = INTERESTS.includes(body.interest) ? body.interest : INTERESTS[0];
  const budget = BUDGETS.includes(body.budget) ? body.budget : BUDGETS[0];
  const email = oneLine(body.email, 254).toLowerCase();
  const topic = TOPICS.includes(body.topic) ? body.topic : TOPICS[0];
  const message = String(body.message || '').replace(/\r\n?/g, '\n').trim().slice(0, 5000);

  if (!name) return reply(422, { ok: false, field: 'name', message: 'Please tell us your name.' });
  if (!EMAIL.test(email)) return reply(422, { ok: false, field: 'email', message: 'Please enter a valid email address.' });
  if (message.length < 10) return reply(422, { ok: false, field: 'message', message: 'Please write a little more so we can help.' });
  if (ads && !org) return reply(422, { ok: false, field: 'org', message: 'Please tell us your company or brand.' });

  const key = process.env.RESEND_API_KEY;
  if (!key) return reply(500, { ok: false, message: SORRY });

  const page = oneLine(body.page, 300);
  const text = (ads ? [
    `New advertising inquiry from wyonolux.com`,
    ``,
    `Name:        ${name}`,
    `Email:       ${email}`,
    `Company:     ${org}`,
    website ? `Website:     ${website}` : null,
    `Interested:  ${interest}`,
    `Budget:      ${budget} per month`,
  ] : [
    `New message from the Wyonolux contact form`,
    ``,
    `Name:  ${name}`,
    `Email: ${email}`,
    `Topic: ${topic}`,
    page ? `Page:  ${page}` : null,
  ]).concat([
    ``,
    `Message:`,
    message,
    ``,
    `-- Reply to this email to answer ${name} directly.`,
  ]).filter((l) => l !== null).join('\n');

  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: ads ? 'Wyonolux Advertising <advertise@news.wyonolux.com>' : FROM,
        to: [ads ? TO_ADS : TO],
        reply_to: email,
        subject: (ads ? `[Wyonolux Advertising] ${org}: ${interest}` : `[Wyonolux] ${topic}: ${name}`).slice(0, 200),
        text,
      }),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      console.error('resend send failed', res.status, err.slice(0, 500));
      return reply(502, { ok: false, message: SORRY });
    }
    return reply(200, { ok: true });
  } catch (e) {
    console.error('resend send error', e);
    return reply(502, { ok: false, message: SORRY });
  }
};

export const config = { path: '/api/contact' };
