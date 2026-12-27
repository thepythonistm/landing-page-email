# Landing Page — React + CSS, orders by email automatically

Mobile-only (max-width 480px) cash-on-delivery order landing page in
French / Arabic, without a logo.

When the customer fills the form and clicks **COMMANDEZ MAINTENANT**,
their info is sent **automatically by email to
`abdelghani.mouhaid94@gmail.com`**. The customer never opens Gmail or
WhatsApp — they stay on the page and see "Commande confirmée !".

## How it works

```
Customer fills form → clicks COMMANDEZ MAINTENANT
      │  POST /api/order
      ▼
server/index.js  (Node backend)
      │  email API / SMTP
      ▼
📧 abdelghani.mouhaid94@gmail.com receives the order
```

A browser alone cannot send email securely, which is why the small
backend is included. It also saves every order to `server/orders.log`
as a backup.

## 1. Choose how the server sends email (one time, ~5 minutes)

### Option A — Resend (recommended, free)

1. Sign up at [resend.com](https://resend.com) **with
   `abdelghani.mouhaid94@gmail.com`**.
2. Go to **API Keys → Create API Key** and copy it.
3. Put it in `.env`: `RESEND_API_KEY=re_...`

Because you signed up with the same address that receives the orders,
Resend's free `onboarding@resend.dev` sender can email you with **no
domain setup**. Free plan: 3,000 emails/month, 100/day.

### Option B — Gmail SMTP

1. Enable **2-Step Verification** on your Google account.
2. Create an **App Password**: Google Account → Security → App passwords.
3. In `.env` set:
   ```
   SMTP_USER=abdelghani.mouhaid94@gmail.com
   SMTP_PASS=your-16-char-app-password
   ```
   Never use your normal Gmail password.

## 2. Configure `.env`

Copy `.env.example` to `.env`. The recipient is already set:

```env
ORDER_METHOD=email
ORDER_RECIPIENT_EMAIL=abdelghani.mouhaid94@gmail.com
RESEND_API_KEY=re_your_key_here
```

## 3. Run locally

```bash
npm install
npm run build
npm run dev:server     # page + API on http://localhost:3001
```

Submit a test order and check your inbox (and spam folder the first time).

## 4. Deploy so customers can order

### Vercel (recommended with GitHub)

Vercel does **not** run `server/index.js` — orders there are handled by
the serverless function in `api/order.js` (already included).

1. Push the project to GitHub and import it in Vercel
   (framework preset: **Vite**).
2. In **Vercel → your project → Settings → Environment Variables**, add:
   ```
   ORDER_RECIPIENT_EMAIL=abdelghani.mouhaid94@gmail.com
   RESEND_API_KEY=re_your_key_here
   EMAIL_FROM=Commandes <onboarding@resend.dev>
   ```
3. **Redeploy** (Deployments → ⋯ → Redeploy) — env vars only apply to
   new deployments.

### Render / Railway / VPS

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Environment variables:** the same ones from your `.env`

## Files

- `src/App.jsx` — page, form, validation, sends order to `/api/order`
- `src/App.css` — all styling (plain CSS)
- `server/index.js` — backend that emails each order automatically
  (also supports the official WhatsApp Business API via
  `ORDER_METHOD=whatsapp`, see `.env.example`)
- `.env.example` — settings to fill in
