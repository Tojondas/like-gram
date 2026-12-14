# LikeGram Authentication, Email, WAF & Security Configuration Guide

## 1. Required Database Migration (Non-Destructive)
Run [auth_security_upgrade.sql](./supabase/auth_security_upgrade.sql) in **Supabase Dashboard → SQL Editor**.
- Adds `email_verified`, `phone_verified`, and `password_updated_at` to `public.profiles` (preserving all existing accounts with `email_verified = TRUE`).
- Creates `email_verifications`, `password_resets`, `user_sessions`, `phone_otps`, `login_attempts`, and `security_logs` with RLS enabled.

## 2. Required Vercel Environment Variables
Add these in **Vercel Dashboard → Project Settings → Environment Variables** (never prefix secrets with `VITE_`):

| Variable | Purpose | Required |
|---|---|---|
| `SUPABASE_URL` | Supabase project URL | Yes |
| `SUPABASE_ANON_KEY` | Supabase anon key for JWT verification | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin key for verified signup, session tracking & token cleanup | Yes (for full `/api/auth`) |
| `AUTH_COOKIE_SECRET` | 32+ char random secret for HMAC-signed verification tickets | Yes |
| `APP_URL` | Production URL (`https://like-gram.vercel.app`) | Yes |
| `RESEND_API_KEY` | Resend API key for branded verification, reset & security emails | Yes (or `BREVO_API_KEY`) |
| `BREVO_API_KEY` | Alternative email provider API key | Optional |
| `EMAIL_FROM` | Verified sender address (e.g. `LikeGram <noreply@yourdomain.com>`) | Yes |
| `TWILIO_ACCOUNT_SID` | Twilio SID for optional SMS OTP during Step 4 | Optional |
| `TWILIO_AUTH_TOKEN` | Twilio Auth Token | Optional |
| `TWILIO_FROM_NUMBER` | Twilio SMS sender phone number | Optional |
| `GIPHY_API_KEY` / `KLIPY_API_KEY` | Global GIF/Sticker search key (`/api/gifs`) | Optional |
| `METERED_DOMAIN` / `METERED_SECRET_KEY` | Global WebRTC TURN credentials (`/api/turn-credentials`) | Existing |
| `ADMIN_PASSCODE` | Server-only admin key (`/api/verify-admin`) | Existing |

## 3. Domain Email Authentication (SPF, DKIM, DMARC)
In your domain DNS provider (e.g. Cloudflare DNS) after verifying your sending domain in Resend or Brevo:
- **SPF**: Add the `TXT` record provided by Resend/Brevo (e.g. `v=spf1 include:_spf.resend.com ~all`).
- **DKIM**: Add the `TXT` / `CNAME` DKIM keys provided in your email provider's Domain Verification page.
- **DMARC**: Add `_dmarc` `TXT` record: `v=DMARC1; p=quarantine; rua=mailto:security@yourdomain.com`.

## 4. Cloudflare WAF & DDoS Protection
1. Proxy your custom domain through **Cloudflare** (Orange Cloud enabled).
2. Enable **Cloudflare Managed Ruleset** & **OWASP Core Ruleset** under **Security → WAF**.
3. Add **Rate Limiting Rules**:
   - `/api/auth*` (`POST`): max 15 requests / minute per IP -> Block/Challenge.
   - `/api/*`: max 60 requests / minute per IP.
4. Set **SSL/TLS Mode** to **Full (Strict)** and enable **Always Use HTTPS**.
