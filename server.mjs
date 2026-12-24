// Wyonolux web server for Hostinger (Node.js app). No npm packages needed.
// Serves the public/ folder and runs the same two form handlers Netlify uses:
//   POST /api/subscribe  and  POST /api/contact
// Needs RESEND_API_KEY and RESEND_SEGMENT_ID in the app's environment variables.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';
import subscribe from './netlify/functions/subscribe.mjs';
import contact from './netlify/functions/contact.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), 'public');
const API = { '/api/subscribe': subscribe, '/api/contact': contact };
const MAX_BODY = 64 * 1024;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon',
};
const BASE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

async function find(path) {
  const full = normalize(join(ROOT, path));
  if (full !== ROOT && !full.startsWith(ROOT + sep)) return null;
  // same lookups as Netlify: exact file, then page.html, then folder/index.html
  for (const f of [full, full.replace(/[\\/]$/, '') + '.html', join(full, 'index.html')]) {
    const s = await stat(f).catch(() => null);
    if (s && s.isFile()) return { file: f, s };
  }
  return null;
}

function sendFile(req, res, status, { file, s }) {
  const ext = extname(file).toLowerCase();
  const etag = `"${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}"`;
  const headers = {
    ...BASE, 'Content-Type': TYPES[ext] || 'application/octet-stream', ETag: etag,
    'Cache-Control': file.startsWith(join(ROOT, 'img') + sep) ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
  };
  if (status === 200 && req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  const text = /^(\.html|\.js|\.css|\.json|\.xml|\.txt|\.svg)$/.test(ext);
  const gzip = text && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (text) headers.Vary = 'Accept-Encoding';
  if (gzip) headers['Content-Encoding'] = 'gzip'; else headers['Content-Length'] = s.size;
  res.writeHead(status, headers);
  if (req.method === 'HEAD') return res.end();
  const src = createReadStream(file);
  src.on('error', () => res.destroy());
  if (gzip) src.pipe(createGzip()).pipe(res); else src.pipe(res);
}

async function api(handler, req, res) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) { res.writeHead(413, { ...BASE, Connection: 'close' }); return res.end(); }
    chunks.push(c);
  }
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
  const out = await handler(new Request('http://localhost' + req.url, {
    method: req.method, headers: { 'content-type': req.headers['content-type'] || '' }, body,
  }));
  res.writeHead(out.status, { ...BASE, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(await out.text());
}

createServer(async (req, res) => {
  try {
    const host = (req.headers.host || '').toLowerCase();
    const [raw] = req.url.split('?', 2);
    if (host === 'www.wyonolux.com') {
      res.writeHead(301, { Location: 'https://wyonolux.com/' + req.url.replace(/^[\\/]+/, '') });
      return res.end();
    }
    if (API[raw]) return await api(API[raw], req, res);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { ...BASE, Allow: 'GET, HEAD' }); return res.end(); }
    let path = null;
    try { path = decodeURIComponent(raw); } catch {}
    const hit = path && !path.includes('\0') ? await find(path) : null;
    if (hit) return sendFile(req, res, 200, hit);
    const missing = await find('/404.html');
    return missing ? sendFile(req, res, 404, missing) : (res.writeHead(404), res.end('Not found'));
  } catch (e) {
    console.error('request failed', e);
    if (!res.headersSent) res.writeHead(500, BASE);
    res.end();
  }
}).listen(process.env.PORT || 3000, () => console.log('Wyonolux is running'));
