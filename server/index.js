// Backend server — receives orders from the landing page and sends them
// AUTOMATICALLY to the seller's email. The customer never opens Gmail
// or WhatsApp; they just click "COMMANDEZ MAINTENANT" and stay on the page.
//
// Default method: EMAIL to abdelghani.mouhaid94@gmail.com
//
// Email sending needs ONE of these (set in .env / hosting settings):
//   A) Resend (recommended, free):  RESEND_API_KEY=re_xxxx
//      Sign up at resend.com WITH abdelghani.mouhaid94@gmail.com, then the
//      free onboarding@resend.dev sender can email that same address —
//      no domain needed. Free plan: 3,000 emails/month, 100/day.
//   B) Gmail SMTP:  SMTP_USER=you@gmail.com  SMTP_PASS=<Gmail App Password>
//      (Google Account > Security > 2-Step Verification > App passwords)
//
// Optional alternative: ORDER_METHOD=whatsapp uses the official WhatsApp
// Business API instead (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
// WHATSAPP_RECIPIENT_NUMBER, optional WHATSAPP_TEMPLATE_NAME).
//
// Secrets live ONLY in environment variables, never in the React frontend.

import http from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from the project root automatically, no matter which folder
// the server is started from or which npm script is used.
const envPath = path.join(__dirname, '..', '.env');
if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    console.warn('Could not load .env:', err.message);
  }
}
const DIST = path.join(__dirname, '..', 'dist');
const PORT = process.env.PORT || 3001;
const GRAPH_VERSION = process.env.GRAPH_API_VERSION || 'v21.0';

const ORDER_METHOD = (process.env.ORDER_METHOD || 'email').toLowerCase();
const ORDER_RECIPIENT_EMAIL =
  process.env.ORDER_RECIPIENT_EMAIL || 'abdelghani.mouhaid94@gmail.com';
const EMAIL_FROM = process.env.EMAIL_FROM || 'Commandes <onboarding@resend.dev>';

const {
  RESEND_API_KEY,
  SMTP_HOST = 'smtp.gmail.com',
  SMTP_PORT = '465',
  SMTP_USER,
  SMTP_PASS,
  WHATSAPP_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID,
  WHATSAPP_RECIPIENT_NUMBER,
  WHATSAPP_TEMPLATE_NAME,
  WHATSAPP_TEMPLATE_LANGUAGE = 'fr',
} = process.env;

const escapeHtml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

function orderText(order) {
  const lines = [
    '🛒 Nouvelle commande / طلب جديد',
    `Commande N°: ${order.id}`,
    '',
    `👤 Nom / الاسم الكامل: ${order.name}`,
    `📞 Téléphone / رقم الهاتف: ${order.phone}`,
    `📍 Adresse / عنوان التوصيل: ${order.address}`,
    `📦 Quantité / الكمية: ${order.quantity}`,
  ];
  if (order.note) lines.push(`💬 Demande spéciale / ملاحظة: ${order.note}`);
  lines.push('', '💳 Paiement à la livraison / الدفع عند الاستلام');
  return lines.join('\n');
}

function orderHtml(order) {
  const row = (label, value) =>
    `<tr><td style="padding:8px 12px;color:#64748b;font-weight:700;white-space:nowrap">${label}</td>` +
    `<td style="padding:8px 12px;color:#0f2557;font-weight:800">${escapeHtml(value)}</td></tr>`;
  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
    <h2 style="color:#0a1f44">🛒 Nouvelle commande / طلب جديد</h2>
    <p style="color:#475569">Commande N°: <strong>${escapeHtml(order.id)}</strong></p>
    <table style="width:100%;border-collapse:collapse;background:#f1f6ff;border-radius:12px">
      ${row('👤 Nom / الاسم الكامل', order.name)}
      ${row('📞 Téléphone / رقم الهاتف', order.phone)}
      ${row('📍 Adresse / عنوان التوصيل', order.address)}
      ${row('📦 Quantité / الكمية', order.quantity)}
      ${order.note ? row('💬 Demande spéciale / ملاحظة', order.note) : ''}
    </table>
    <p style="color:#475569">💳 Paiement à la livraison / الدفع عند الاستلام</p>
  </div>`;
}

async function sendEmail(order) {
  const subject = `🛒 Nouvelle commande — ${order.name} — ${order.phone}`;
  const text = orderText(order);
  const html = orderHtml(order);

  // Option A: Resend API
  if (RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: EMAIL_FROM, to: [ORDER_RECIPIENT_EMAIL], subject, text, html }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('Resend error:', res.status, JSON.stringify(data));
      throw new Error(data?.message || `Email service error (${res.status})`);
    }
    return data;
  }

  // Option B: SMTP (e.g. Gmail with an App Password)
  if (SMTP_USER && SMTP_PASS) {
    const nodemailer = (await import('nodemailer')).default;
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: Number(SMTP_PORT) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    return transporter.sendMail({
      from: SMTP_USER,
      to: ORDER_RECIPIENT_EMAIL,
      subject,
      text,
      html,
    });
  }

  throw new Error(
    'Email is not configured: set RESEND_API_KEY, or SMTP_USER + SMTP_PASS, in .env'
  );
}

// --- Optional: official WhatsApp Business API (ORDER_METHOD=whatsapp) ---
const cleanParam = (v) =>
  String(v ?? '-').replace(/[\n\r\t]+/g, ' ').replace(/ {4,}/g, '   ').trim() || '-';

async function sendWhatsApp(order) {
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_RECIPIENT_NUMBER) {
    throw new Error('WhatsApp is not configured in .env');
  }
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const payload = WHATSAPP_TEMPLATE_NAME
    ? {
        messaging_product: 'whatsapp',
        to: WHATSAPP_RECIPIENT_NUMBER,
        type: 'template',
        template: {
          name: WHATSAPP_TEMPLATE_NAME,
          language: { code: WHATSAPP_TEMPLATE_LANGUAGE },
          components: [{
            type: 'body',
            parameters: [order.name, order.phone, order.address, String(order.quantity), order.note || '-']
              .map((text) => ({ type: 'text', text: cleanParam(text) })),
          }],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to: WHATSAPP_RECIPIENT_NUMBER,
        type: 'text',
        text: { body: orderText(order) },
      };

  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('WhatsApp API error:', res.status, JSON.stringify(data));
    throw new Error(data?.error?.message || `WhatsApp API error (${res.status})`);
  }
  return data;
}

async function deliverOrder(order) {
  if (ORDER_METHOD === 'whatsapp') return sendWhatsApp(order);
  return sendEmail(order); // default: email
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}

async function handleOrder(req, res) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20_000) return sendJson(res, 413, { ok: false, error: 'Payload too large' });
  }

  let body;
  try {
    body = JSON.parse(raw || '{}');
  } catch {
    return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
  }

  const order = {
    id: `CMD-${Date.now().toString(36).toUpperCase()}`,
    name: String(body.name || '').trim(),
    phone: String(body.phone || '').trim(),
    address: String(body.address || '').trim(),
    note: String(body.note || '').trim(),
    quantity: Math.max(1, Math.min(99, parseInt(body.quantity, 10) || 1)),
    receivedAt: new Date().toISOString(),
  };

  if (!order.name || !order.phone || !order.address) {
    return sendJson(res, 400, { ok: false, error: 'Name, phone and address are required' });
  }

  // Backup record so a failed email never silently loses a sale.
  appendFile(path.join(__dirname, 'orders.log'), JSON.stringify(order) + '\n').catch(() => {});

  try {
    await deliverOrder(order);
    return sendJson(res, 200, { ok: true, orderId: order.id });
  } catch (err) {
    console.error('Order delivery failed:', err.message);
    return sendJson(res, 502, { ok: false, error: err.message });
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

async function serveStatic(req, res) {
  let filePath = path.join(DIST, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!filePath.startsWith(DIST) || !existsSync(filePath)) {
    filePath = path.join(DIST, 'index.html');
  }
  try {
    const content = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(content);
  } catch {
    sendJson(res, 404, { ok: false, error: 'Not found. Did you run `npm run build`?' });
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();

  if (req.url === '/api/order' && req.method === 'POST') return handleOrder(req, res);
  if (req.url === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      method: ORDER_METHOD,
      emailConfigured: Boolean(RESEND_API_KEY || (SMTP_USER && SMTP_PASS)),
      recipient: ORDER_METHOD === 'email' ? ORDER_RECIPIENT_EMAIL : undefined,
    });
  }
  if (req.method === 'GET') return serveStatic(req, res);
  return sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Order method: ${ORDER_METHOD} -> ${ORDER_RECIPIENT_EMAIL}`);
  if (ORDER_METHOD === 'email' && !RESEND_API_KEY && !(SMTP_USER && SMTP_PASS)) {
    console.warn('⚠️  No RESEND_API_KEY or SMTP credentials set — set one in .env to receive orders by email');
  }
});
