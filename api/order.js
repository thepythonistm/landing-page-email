// Vercel Serverless Function — POST /api/order
// Vercel does NOT run server/index.js; this file is what handles orders
// when the site is deployed on Vercel. It emails each order automatically
// to ORDER_RECIPIENT_EMAIL. Set the env vars in:
// Vercel Dashboard > your project > Settings > Environment Variables
//   ORDER_RECIPIENT_EMAIL=abdelghani.mouhaid94@gmail.com
//   RESEND_API_KEY=re_...        (or SMTP_USER + SMTP_PASS)
//   EMAIL_FROM=Commandes <onboarding@resend.dev>

const ORDER_RECIPIENT_EMAIL =
  process.env.ORDER_RECIPIENT_EMAIL || 'abdelghani.mouhaid94@gmail.com';
const EMAIL_FROM = process.env.EMAIL_FROM || 'Commandes <onboarding@resend.dev>';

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

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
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

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const nodemailer = (await import('nodemailer')).default;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    return transporter.sendMail({ from: process.env.SMTP_USER, to: ORDER_RECIPIENT_EMAIL, subject, text, html });
  }

  throw new Error('Email is not configured: set RESEND_API_KEY in Vercel Environment Variables');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const order = {
    id: `CMD-${Date.now().toString(36).toUpperCase()}`,
    name: String(body.name || '').trim(),
    phone: String(body.phone || '').trim(),
    address: String(body.address || '').trim(),
    note: String(body.note || '').trim(),
    quantity: Math.max(1, Math.min(99, parseInt(body.quantity, 10) || 1)),
  };

  if (!order.name || !order.phone || !order.address) {
    return res.status(400).json({ ok: false, error: 'Name, phone and address are required' });
  }

  try {
    await sendEmail(order);
    return res.status(200).json({ ok: true, orderId: order.id });
  } catch (err) {
    console.error('Order delivery failed:', err.message);
    return res.status(502).json({ ok: false, error: err.message });
  }
}
