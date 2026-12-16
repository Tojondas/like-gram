import crypto from "node:crypto";

// Ephemeral per-instance IP rate limiter (secondary defense alongside WAF & DB lockout)
const ipBuckets = new Map();
function isIpRateLimited(key, limit = 20, windowMs = 300_000) {
  const now = Date.now();
  const entry = ipBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    ipBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

function sha256(val) {
  return crypto.createHash("sha256").update(String(val || "")).digest("hex");
}

function getEnv() {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const cookieSecret = (
    process.env.AUTH_COOKIE_SECRET ||
    serviceRoleKey ||
    supabaseAnonKey ||
    ""
  ).trim();
  const appUrl = (
    process.env.APP_URL ||
    process.env.VITE_APP_URL ||
    "https://like-gram.vercel.app"
  )
    .trim()
    .replace(/\/+$/, "");
  return {
    supabaseUrl,
    supabaseAnonKey,
    serviceRoleKey,
    cookieSecret,
    appUrl,
    resendKey: (process.env.RESEND_API_KEY || "").trim(),
    brevoKey: (process.env.BREVO_API_KEY || "").trim(),
    emailFrom: (process.env.EMAIL_FROM || "LikeGram <onboarding@resend.dev>").trim(),
    twilioSid: (process.env.TWILIO_ACCOUNT_SID || "").trim(),
    twilioToken: (process.env.TWILIO_AUTH_TOKEN || "").trim(),
    twilioFrom: (process.env.TWILIO_FROM_NUMBER || "").trim(),
  };
}

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  const out = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function appendCookie(res, name, value, { maxAge, isHttps } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (isHttps) parts.push("Secure");
  if (typeof maxAge === "number") parts.push(`Max-Age=${maxAge}`);
  const prev = res.getHeader("Set-Cookie");
  const next = Array.isArray(prev) ? [...prev, parts.join("; ")] : prev ? [prev, parts.join("; ")] : [parts.join("; ")];
  res.setHeader("Set-Cookie", next);
}

function clearAuthCookies(res, isHttps) {
  appendCookie(res, "lg_refresh", "", { maxAge: 0, isHttps });
  appendCookie(res, "lg_sid", "", { maxAge: 0, isHttps });
}

function signTicket(payloadObj, secret) {
  const encoded = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyTicket(token, secret) {
  if (!token || !secret || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!data?.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function isStrongPassword(pw) {
  if (typeof pw !== "string" || pw.length < 8) return false;
  return (
    /[a-z]/.test(pw) &&
    /[A-Z]/.test(pw) &&
    /[0-9]/.test(pw) &&
    /[^A-Za-z0-9]/.test(pw)
  );
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 6 && digits.length <= 15 ? String(phone).trim() : "";
}

async function sbAdminFetch(env, path, options = {}) {
  const key = env.serviceRoleKey;
  if (!key) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  const resp = await fetch(`${env.supabaseUrl}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await resp.json().catch(() => null);
  return { ok: resp.ok, status: resp.status, data };
}

async function logSecurityEvent(env, { user_id = null, event_type, ip, ua, metadata = {} }) {
  if (!env.serviceRoleKey) return;
  try {
    await sbAdminFetch(env, "/rest/v1/security_logs", {
      method: "POST",
      body: JSON.stringify({
        user_id,
        event_type,
        ip_address: String(ip || "").slice(0, 64),
        user_agent: String(ua || "").slice(0, 240),
        metadata,
      }),
    });
  } catch {
    // Non-fatal audit logging failure
  }
}

async function sendBrandedEmail(env, { to, subject, heading, bodyHtml, ctaText, ctaUrl }) {
  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;background:#EDF4FF;padding:32px 16px;">
      <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:18px;border:1px solid #DCE6F7;overflow:hidden;">
        <div style="background:#0866FF;padding:20px 28px;color:#FFFFFF;font-size:20px;font-weight:800;">
          LikeGram
        </div>
        <div style="padding:28px;color:#0F172A;">
          <h2 style="margin:0 0 12px;font-size:20px;color:#0F172A;">${heading}</h2>
          <div style="font-size:14px;line-height:1.6;color:#334155;">${bodyHtml}</div>
          ${
            ctaUrl
              ? `<div style="margin:24px 0;">
                  <a href="${ctaUrl}" style="display:inline-block;background:#0866FF;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:999px;">
                    ${ctaText}
                  </a>
                </div>
                <p style="font-size:12px;color:#64748B;word-break:break-all;">Or copy this link: ${ctaUrl}</p>`
              : ""
          }
          <hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0 16px;" />
          <p style="font-size:11px;color:#64748B;margin:0;">
            If you did not request this email, you can safely ignore it.
          </p>
        </div>
      </div>
    </div>
  `;

  const useBrevoFirst = Boolean(
    env.brevoKey && (!env.resendKey || env.emailFrom.toLowerCase().includes("resend.dev"))
  );

  const tryResend = async () => {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [to],
        subject,
        html,
      }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      return { ok: false, message: err?.message || "Email provider rejected the request" };
    }
    return { ok: true, provider: "resend" };
  };

  const tryBrevo = async () => {
    const senderMatch = env.emailFrom.match(/^(.*)<([^>]+)>$/);
    const senderName = senderMatch ? senderMatch[1].trim() : "LikeGram";
    const senderEmail = senderMatch ? senderMatch[2].trim() : env.emailFrom;
    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": env.brevoKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      return { ok: false, message: err?.message || "Brevo email delivery failed" };
    }
    return { ok: true, provider: "brevo" };
  };

  if (useBrevoFirst) {
    const brevoRes = await tryBrevo();
    if (brevoRes.ok || !env.resendKey) return brevoRes;
  }

  if (env.resendKey) {
    const resendRes = await tryResend();
    if (resendRes.ok) return resendRes;
    if (env.brevoKey) {
      return await tryBrevo();
    }
    return resendRes;
  }

  if (env.brevoKey) {
    return await tryBrevo();
  }

  return {
    ok: false,
    needsEmailProvider: true,
    message:
      "Email delivery provider is not configured on the server. Add RESEND_API_KEY (or BREVO_API_KEY) and EMAIL_FROM in Vercel Environment Variables.",
  };
}

/**
 * Resolves the verified Supabase user ID from Bearer JWT or falls back to rotating the
 * HttpOnly server session cookies (`lg_sid` + `lg_refresh`) when the client JWT expired.
 */
async function resolveAuthenticatedUser(req, res, env, isHttps) {
  const authHeader = req.headers.authorization || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (bearer && bearer !== "supabase-session") {
    try {
      const userResp = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${bearer}`, apikey: env.supabaseAnonKey },
      });
      const authUser = await userResp.json().catch(() => null);
      if (userResp.ok && authUser?.id) {
        return { userId: authUser.id, freshSession: null };
      }
    } catch {
      // Fall back to HttpOnly cookie session
    }
  }

  const cookies = parseCookies(req);
  const sid = cookies.lg_sid;
  const refreshToken = cookies.lg_refresh;
  if (!refreshToken) return null;

  let rememberMe = true;
  if (env.serviceRoleKey && sid) {
    const sessRes = await sbAdminFetch(
      env,
      `/rest/v1/user_sessions?id=eq.${encodeURIComponent(sid)}&select=*&limit=1`
    );
    const sessRow = Array.isArray(sessRes.data) ? sessRes.data[0] : null;
    if (
      !sessRow ||
      sessRow.revoked_at ||
      new Date(sessRow.expires_at).getTime() <= Date.now() ||
      sessRow.refresh_token_hash !== sha256(refreshToken)
    ) {
      return null;
    }
    rememberMe = Boolean(sessRow.remember_me);
  }

  const rotResp = await fetch(`${env.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      apikey: env.supabaseAnonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const rotData = await rotResp.json().catch(() => null);
  if (!rotResp.ok || !rotData?.access_token || !rotData?.user?.id) {
    return null;
  }

  if (env.serviceRoleKey && sid && rotData.refresh_token) {
    await sbAdminFetch(env, `/rest/v1/user_sessions?id=eq.${encodeURIComponent(sid)}`, {
      method: "PATCH",
      body: JSON.stringify({
        refresh_token_hash: sha256(rotData.refresh_token),
        last_seen_at: new Date().toISOString(),
      }),
    });
  }
  if (rotData.refresh_token) {
    const cookieOpts = rememberMe ? { maxAge: 30 * 86400, isHttps } : { isHttps };
    appendCookie(res, "lg_refresh", rotData.refresh_token, cookieOpts);
  }

  return {
    userId: rotData.user.id,
    freshSession: {
      access_token: rotData.access_token,
      refresh_token: rotData.refresh_token,
      expires_at: rotData.expires_at,
    },
  };
}

/**
 * Validates a base64 image data URL and uploads it to the `reels` Storage bucket
 * under `profiles/<userId>/...` using the server Service Role key.
 */
async function uploadImageDataUrlToReelsStorage(env, userId, imageDataUrl, kind = "avatar") {
  if (typeof imageDataUrl !== "string") {
    return { ok: false, message: "Invalid image data." };
  }
  const match = imageDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return { ok: false, message: "Only JPG, PNG, WebP, or GIF images are allowed." };
  }

  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length) {
    return { ok: false, message: "Empty image payload." };
  }
  if (buffer.length > 4 * 1024 * 1024) {
    return { ok: false, message: "Cropped image must be smaller than 4MB." };
  }

  const safeKind = kind === "cover" ? "cover" : "avatar";
  const ext = mimeType.split("/")[1] === "jpeg" ? "jpg" : mimeType.split("/")[1] || "jpg";
  const version = Date.now();
  const path = `profiles/${userId}/${safeKind}-${version}-${crypto.randomBytes(3).toString("hex")}.${ext}`;

  const uploadResp = await fetch(`${env.supabaseUrl}/storage/v1/object/reels/${path}`, {
    method: "POST",
    headers: {
      apikey: env.serviceRoleKey,
      Authorization: `Bearer ${env.serviceRoleKey}`,
      "Content-Type": mimeType,
      "cache-control": "max-age=31536000",
      "x-upsert": "true",
    },
    body: buffer,
  });

  if (!uploadResp.ok) {
    const errBody = await uploadResp.json().catch(() => null);
    return {
      ok: false,
      message: errBody?.message || errBody?.error || `Storage upload failed (${uploadResp.status}).`,
    };
  }

  return {
    ok: true,
    path,
    url: `${env.supabaseUrl}/storage/v1/object/public/reels/${path}?v=${version}`,
  };
}

function mapProfile(p) {
  if (!p) return null;
  return {
    user_id: p.id,
    first_name: p.first_name || "User",
    last_name: p.last_name || "",
    email: p.email,
    phone: p.phone || "",
    dob: p.dob || "",
    gender: p.gender || "others",
    role: p.role || "user",
    status: p.status || "active",
    bio: p.bio || "",
    cover_pic: p.cover_pic || "",
    work: p.work || "",
    location: p.location || "",
    hometown: p.hometown || "",
    interests: p.interests || "",
    email_verified: p.email_verified !== false,
    phone_verified: Boolean(p.phone_verified),
    profile_completed: Boolean(p.profile_completed),
    profile_pic:
      p.profile_pic ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${p.first_name || "U"} ${p.last_name || ""}`
      )}&background=f59e0b&color=0b0f17&bold=true&size=128`,
    created_at: p.created_at,
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const env = getEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return res.status(500).json({ ok: false, message: "Server auth configuration missing." });
  }

  const clientIp =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const userAgent = String(req.headers["user-agent"] || "").slice(0, 240);
  const isHttps =
    req.headers["x-forwarded-proto"] === "https" ||
    Boolean(req.headers.origin?.startsWith("https://"));

  // CSRF Origin validation on mutating requests
  if (req.method === "POST") {
    const origin = req.headers.origin || "";
    const host = req.headers.host || "";
    if (origin && host && !origin.includes(host) && !origin.includes("localhost")) {
      return res.status(403).json({ ok: false, message: "Cross-origin request blocked." });
    }
  }

  const action = String(req.query?.action || "").trim();

  // ------------------------------------------------------------------
  // 1. REGISTER EMAIL -> sends customized 6-digit OTP to email (and SMS if configured)
  // ------------------------------------------------------------------
  if (action === "register-email" && req.method === "POST") {
    if (isIpRateLimited(`reg:${clientIp}`, 12, 300_000)) {
      return res.status(429).json({
        ok: false,
        message: "Too many OTP requests. Please wait a few minutes.",
      });
    }
    if (!env.serviceRoleKey) {
      return res.status(500).json({
        ok: false,
        needsServiceRole: true,
        message: "SUPABASE_SERVICE_ROLE_KEY is required on the server for verified registration.",
      });
    }

    const email = String(req.body?.email || "").trim().toLowerCase();
    const rawPhone = String(req.body?.phone || "").trim();
    const phone = rawPhone ? normalizePhone(rawPhone) : "";
    if (!isValidEmail(email)) {
      return res.status(400).json({ ok: false, message: "Please enter a valid email address." });
    }
    if (rawPhone && !phone) {
      return res.status(400).json({ ok: false, message: "Please enter a valid phone number." });
    }

    // Check if email OTP attempts are currently locked out due to brute force
    const otpAttemptKey = sha256(`otp:${email}`);
    const otpLockCheck = await sbAdminFetch(
      env,
      `/rest/v1/login_attempts?attempt_key=eq.${encodeURIComponent(otpAttemptKey)}&select=*&limit=1`
    );
    const otpLockRow = Array.isArray(otpLockCheck.data) ? otpLockCheck.data[0] : null;
    if (otpLockRow?.locked_until && new Date(otpLockRow.locked_until).getTime() > Date.now()) {
      const mins = Math.max(1, Math.ceil((new Date(otpLockRow.locked_until).getTime() - Date.now()) / 60_000));
      return res.status(429).json({
        ok: false,
        message: `Too many failed OTP attempts. Try again in ${mins} minute(s).`,
      });
    }

    const existing = await sbAdminFetch(
      env,
      `/rest/v1/profiles?email=ilike.${encodeURIComponent(email)}&select=id&limit=1`
    );
    if (existing.ok && Array.isArray(existing.data) && existing.data.length > 0) {
      return res.status(409).json({
        ok: false,
        alreadyRegistered: true,
        message: "This email is already registered. Please log in instead.",
      });
    }

    if (phone) {
      const cleanDigits = phone.replace(/\D/g, "");
      const dupPhone = await sbAdminFetch(
        env,
        `/rest/v1/profiles?or=(phone.eq.${encodeURIComponent(phone)},phone.eq.${encodeURIComponent(cleanDigits)})&select=id&limit=1`
      );
      if (dupPhone.ok && Array.isArray(dupPhone.data) && dupPhone.data.length > 0) {
        return res.status(409).json({
          ok: false,
          message: "This phone number is already registered with another account.",
        });
      }
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpHash = sha256(`otp:${email}:${otpCode}`);
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

    // Remove previous pending OTP rows for this unregistered email before inserting fresh OTP
    await sbAdminFetch(
      env,
      `/rest/v1/email_verifications?email=ilike.${encodeURIComponent(email)}`,
      { method: "DELETE" }
    );

    const insertRes = await sbAdminFetch(env, "/rest/v1/email_verifications", {
      method: "POST",
      body: JSON.stringify({
        email,
        token_hash: otpHash,
        expires_at: expiresAt,
        ip_address: clientIp,
      }),
    });
    if (!insertRes.ok) {
      return res.status(500).json({
        ok: false,
        message: "Could not initialize OTP verification. Ensure auth_security_upgrade.sql is applied.",
      });
    }

    const spacedOtp = otpCode.split("").join(" ");
    const mail = await sendBrandedEmail(env, {
      to: email,
      subject: `${otpCode} is your LikeGram verification code`,
      heading: "Your LikeGram verification code",
      bodyHtml: `
        <p>Use the 6-digit OTP below to verify your account on <strong>LikeGram</strong>:</p>
        <div style="margin:22px 0;padding:18px 16px;text-align:center;background:#EFF6FF;border:1.5px dashed #93C5FD;border-radius:14px;">
          <span style="font-family:'Segoe UI',monospace,sans-serif;font-size:32px;font-weight:800;letter-spacing:6px;color:#0866FF;">${spacedOtp}</span>
        </div>
        <p style="margin:0 0 8px;">This code is valid for <strong>10 minutes</strong> and can only be used once.</p>
        <p style="margin:0;color:#64748B;font-size:12px;">Never share this OTP with anyone.</p>
      `,
      ctaText: "",
      ctaUrl: "",
    });

    let smsSent = false;
    if (phone && env.twilioSid && env.twilioToken && env.twilioFrom) {
      try {
        await sbAdminFetch(env, "/rest/v1/phone_otps", {
          method: "POST",
          body: JSON.stringify({
            email,
            phone,
            otp_hash: sha256(`${email}:${phone}:${otpCode}`),
            expires_at: expiresAt,
          }),
        });
        const form = new URLSearchParams({
          To: phone,
          From: env.twilioFrom,
          Body: `Your LikeGram OTP is ${otpCode}. Valid for 10 minutes.`,
        });
        const smsResp = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${env.twilioSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${Buffer.from(`${env.twilioSid}:${env.twilioToken}`).toString("base64")}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: form.toString(),
          }
        );
        smsSent = smsResp.ok;
      } catch {
        smsSent = false;
      }
    }

    if (!mail.ok && !smsSent) {
      await sbAdminFetch(
        env,
        `/rest/v1/email_verifications?email=ilike.${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );
      const rawMsg = String(mail.message || "");
      const friendlyMsg = rawMsg.toLowerCase().includes("only send testing emails")
        ? "Resend free testing mode can only send to your own email. Add BREVO_API_KEY (free, no domain required) + EMAIL_FROM in Vercel, or verify a domain on Resend."
        : rawMsg;
      return res.status(mail.needsEmailProvider ? 503 : 502).json({
        ok: false,
        needsEmailProvider: Boolean(mail.needsEmailProvider),
        message: friendlyMsg,
      });
    }

    return res.status(200).json({
      ok: true,
      delivery: mail.ok && smsSent ? "email+sms" : smsSent ? "sms" : "email",
      message:
        mail.ok && smsSent
          ? "6-digit OTP sent to your email and phone!"
          : smsSent
          ? "6-digit OTP sent to your phone via SMS!"
          : "6-digit OTP sent to your email!",
    });
  }

  // ------------------------------------------------------------------
  // 2. VERIFY OTP (6-digit code) OR LEGACY TOKEN -> issues HttpOnly reg ticket
  // ------------------------------------------------------------------
  if (action === "verify-email" && req.method === "POST") {
    if (isIpRateLimited(`verify:${clientIp}`, 20, 300_000)) {
      return res.status(429).json({ ok: false, message: "Too many attempts. Please wait." });
    }
    if (!env.serviceRoleKey) {
      return res.status(500).json({ ok: false, message: "Server configuration incomplete." });
    }

    const emailInput = String(req.body?.email || "").trim().toLowerCase();
    const otpInput = String(req.body?.otp || "").replace(/\D/g, "").slice(0, 6);
    const legacyToken = String(req.body?.token || "").trim();

    if (emailInput && otpInput) {
      if (!isValidEmail(emailInput) || otpInput.length !== 6) {
        return res.status(400).json({ ok: false, message: "Enter a valid 6-digit OTP." });
      }

      const otpAttemptKey = sha256(`otp:${emailInput}`);
      const lockCheck = await sbAdminFetch(
        env,
        `/rest/v1/login_attempts?attempt_key=eq.${encodeURIComponent(otpAttemptKey)}&select=*&limit=1`
      );
      const lockRow = Array.isArray(lockCheck.data) ? lockCheck.data[0] : null;
      if (lockRow?.locked_until && new Date(lockRow.locked_until).getTime() > Date.now()) {
        const mins = Math.max(1, Math.ceil((new Date(lockRow.locked_until).getTime() - Date.now()) / 60_000));
        return res.status(429).json({
          ok: false,
          message: `Too many wrong OTP attempts. Try again in ${mins} minute(s).`,
        });
      }

      const otpHash = sha256(`otp:${emailInput}:${otpInput}`);
      const lookup = await sbAdminFetch(
        env,
        `/rest/v1/email_verifications?token_hash=eq.${encodeURIComponent(otpHash)}&select=*&limit=1`
      );
      const row = Array.isArray(lookup.data) ? lookup.data[0] : null;

      if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
        const nextFails = (lockRow?.failed_count || 0) + 1;
        const lockedUntil =
          nextFails >= 5 ? new Date(Date.now() + 10 * 60_000).toISOString() : null;
        await sbAdminFetch(env, "/rest/v1/login_attempts?on_conflict=attempt_key", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({
            attempt_key: otpAttemptKey,
            failed_count: nextFails,
            last_failed_at: new Date().toISOString(),
            locked_until: lockedUntil,
          }),
        });
        return res.status(row && new Date(row.expires_at).getTime() <= Date.now() ? 410 : 400).json({
          ok: false,
          expired: Boolean(row && new Date(row.expires_at).getTime() <= Date.now()),
          message:
            nextFails >= 5
              ? "Too many wrong OTP attempts. Locked for 10 minutes."
              : "Invalid or expired 6-digit OTP.",
        });
      }

      await sbAdminFetch(env, `/rest/v1/email_verifications?id=eq.${row.id}`, {
        method: "PATCH",
        body: JSON.stringify({ used_at: new Date().toISOString() }),
      });
      await sbAdminFetch(
        env,
        `/rest/v1/login_attempts?attempt_key=eq.${encodeURIComponent(otpAttemptKey)}`,
        { method: "DELETE" }
      );

      const ticket = signTicket(
        {
          email: row.email,
          purpose: "complete-registration",
          exp: Date.now() + 30 * 60_000,
        },
        env.cookieSecret
      );
      appendCookie(res, "lg_reg_ticket", ticket, { maxAge: 1800, isHttps });

      return res.status(200).json({
        ok: true,
        email: row.email,
        message: "OTP verified! Now set your password and profile.",
      });
    }

    if (!legacyToken || legacyToken.length < 32) {
      return res.status(400).json({ ok: false, message: "Enter your 6-digit OTP to verify." });
    }

    const tokenHash = sha256(legacyToken);
    const lookup = await sbAdminFetch(
      env,
      `/rest/v1/email_verifications?token_hash=eq.${encodeURIComponent(tokenHash)}&select=*&limit=1`
    );
    const row = Array.isArray(lookup.data) ? lookup.data[0] : null;
    if (!row) {
      return res.status(400).json({ ok: false, message: "Invalid verification code." });
    }
    if (row.used_at) {
      return res.status(400).json({
        ok: false,
        expired: true,
        email: row.email,
        message: "This code has already been used. Request a new OTP below.",
      });
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      return res.status(410).json({
        ok: false,
        expired: true,
        email: row.email,
        message: "This code has expired. Request a new OTP.",
      });
    }

    await sbAdminFetch(env, `/rest/v1/email_verifications?id=eq.${row.id}`, {
      method: "PATCH",
      body: JSON.stringify({ used_at: new Date().toISOString() }),
    });

    const ticket = signTicket(
      {
        email: row.email,
        purpose: "complete-registration",
        exp: Date.now() + 30 * 60_000,
      },
      env.cookieSecret
    );
    appendCookie(res, "lg_reg_ticket", ticket, { maxAge: 1800, isHttps });

    return res.status(200).json({
      ok: true,
      email: row.email,
      message: "Email verified! Create your password to continue.",
    });
  }

  // ------------------------------------------------------------------
  // 3. OPTIONAL SMS OTP SEND / VERIFY (Twilio when configured)
  // ------------------------------------------------------------------
  if (action === "send-phone-otp" && req.method === "POST") {
    const cookies = parseCookies(req);
    const ticket = verifyTicket(cookies.lg_reg_ticket, env.cookieSecret);
    if (!ticket) {
      return res.status(401).json({ ok: false, message: "Verify your email first." });
    }
    const phone = normalizePhone(req.body?.phone);
    if (!phone) {
      return res.status(400).json({ ok: false, message: "Enter a valid phone number." });
    }
    if (!env.twilioSid || !env.twilioToken || !env.twilioFrom) {
      return res.status(200).json({
        ok: true,
        smsConfigured: false,
        message: "SMS OTP provider is not configured; phone number validated without OTP.",
      });
    }

    const code = String(crypto.randomInt(100000, 999999));
    await sbAdminFetch(env, "/rest/v1/phone_otps", {
      method: "POST",
      body: JSON.stringify({
        email: ticket.email,
        phone,
        otp_hash: sha256(`${ticket.email}:${phone}:${code}`),
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      }),
    });

    const form = new URLSearchParams({
      To: phone,
      From: env.twilioFrom,
      Body: `Your LikeGram verification code is ${code}. It expires in 10 minutes.`,
    });
    const smsResp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.twilioSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${env.twilioSid}:${env.twilioToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      }
    );
    if (!smsResp.ok) {
      return res.status(502).json({ ok: false, message: "Could not send SMS OTP. Check phone format." });
    }
    return res.status(200).json({ ok: true, smsConfigured: true, message: "OTP sent to your phone." });
  }

  // ------------------------------------------------------------------
  // 4. COMPLETE REGISTRATION (creates user, profile, persistent session)
  // ------------------------------------------------------------------
  if (action === "complete-registration" && req.method === "POST") {
    if (isIpRateLimited(`complete:${clientIp}`, 12, 300_000)) {
      return res.status(429).json({ ok: false, message: "Too many attempts. Please wait." });
    }
    if (!env.serviceRoleKey) {
      return res.status(500).json({ ok: false, message: "Server configuration incomplete." });
    }

    const cookies = parseCookies(req);
    const ticket = verifyTicket(cookies.lg_reg_ticket, env.cookieSecret);
    if (!ticket || ticket.purpose !== "complete-registration") {
      return res.status(401).json({
        ok: false,
        message: "Email verification session expired. Please verify your email again.",
      });
    }

    const first_name = String(req.body?.first_name || "").trim();
    const last_name = String(req.body?.last_name || "").trim();
    const gender = ["male", "female", "others"].includes(req.body?.gender) ? req.body.gender : "others";
    const dob = String(req.body?.dob || "").trim();
    const password = String(req.body?.password || "");
    const rawPhone = String(req.body?.phone || "").trim();
    const phone = rawPhone ? normalizePhone(rawPhone) : "";
    const otpCode = String(req.body?.otp || "").trim();

    if (!first_name) {
      return res.status(400).json({ ok: false, message: "First name is required." });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({
        ok: false,
        message: "Password must be at least 8 characters with uppercase, lowercase, number, and symbol.",
      });
    }
    if (rawPhone && !phone) {
      return res.status(400).json({ ok: false, message: "Please enter a valid phone number." });
    }

    // Prevent duplicate phone registrations if a phone number is supplied
    if (phone) {
      const cleanDigits = phone.replace(/\D/g, "");
      const dupPhone = await sbAdminFetch(
        env,
        `/rest/v1/profiles?or=(phone.eq.${encodeURIComponent(phone)},phone.eq.${encodeURIComponent(cleanDigits)})&select=id&limit=1`
      );
      if (dupPhone.ok && Array.isArray(dupPhone.data) && dupPhone.data.length > 0) {
        return res.status(409).json({
          ok: false,
          message: "This phone number is already registered with another account.",
        });
      }
    }

    let phoneVerified = false;
    if (phone && env.twilioSid && env.twilioToken && env.twilioFrom) {
      if (!otpCode) {
        return res.status(400).json({ ok: false, message: "Please enter the SMS OTP code." });
      }
      const otpHash = sha256(`${ticket.email}:${phone}:${otpCode}`);
      const otpCheck = await sbAdminFetch(
        env,
        `/rest/v1/phone_otps?email=ilike.${encodeURIComponent(ticket.email)}&phone=eq.${encodeURIComponent(phone)}&otp_hash=eq.${encodeURIComponent(otpHash)}&verified_at=is.null&order=created_at.desc&limit=1`
      );
      const otpRow = Array.isArray(otpCheck.data) ? otpCheck.data[0] : null;
      if (!otpRow || new Date(otpRow.expires_at).getTime() <= Date.now()) {
        return res.status(400).json({ ok: false, message: "Invalid or expired SMS OTP." });
      }
      await sbAdminFetch(env, `/rest/v1/phone_otps?id=eq.${otpRow.id}`, {
        method: "PATCH",
        body: JSON.stringify({ verified_at: new Date().toISOString() }),
      });
      phoneVerified = true;
    }

    // Create confirmed Supabase Auth user (hashes password server-side via bcrypt/argon2)
    const createAuth = await sbAdminFetch(env, "/auth/v1/admin/users", {
      method: "POST",
      body: JSON.stringify({
        email: ticket.email,
        password,
        email_confirm: true,
        user_metadata: { first_name, last_name, phone, dob, gender },
      }),
    });

    if (!createAuth.ok || !createAuth.data?.id) {
      return res.status(createAuth.status === 422 ? 409 : 400).json({
        ok: false,
        message: createAuth.data?.msg || createAuth.data?.message || "Could not create user account.",
      });
    }

    const userId = createAuth.data.id;
    const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      `${first_name} ${last_name}`.trim()
    )}&background=dbeafe&color=1d4ed8&bold=true&size=128`;

    await sbAdminFetch(env, "/rest/v1/profiles", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        id: userId,
        first_name,
        last_name,
        email: ticket.email,
        phone,
        dob,
        gender,
        role: "user",
        status: "active",
        email_verified: true,
        phone_verified: phoneVerified,
        password_updated_at: new Date().toISOString(),
        profile_pic: defaultAvatar,
      }),
    });

    // Establish real authenticated session + persistent HttpOnly cookies
    const tokenResp = await fetch(`${env.supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: env.supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: ticket.email, password }),
    });
    const sessionData = await tokenResp.json().catch(() => null);
    if (!tokenResp.ok || !sessionData?.access_token) {
      return res.status(500).json({ ok: false, message: "Account created, please log in." });
    }

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
    const sessInsert = await sbAdminFetch(env, "/rest/v1/user_sessions", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: userId,
        refresh_token_hash: sha256(sessionData.refresh_token),
        remember_me: true,
        user_agent: userAgent,
        ip_address: clientIp,
        expires_at: expiresAt,
      }),
    });
    const sessionRow = Array.isArray(sessInsert.data) ? sessInsert.data[0] : null;

    appendCookie(res, "lg_reg_ticket", "", { maxAge: 0, isHttps });
    if (sessionRow?.id && sessionData.refresh_token) {
      appendCookie(res, "lg_sid", sessionRow.id, { maxAge: 30 * 86400, isHttps });
      appendCookie(res, "lg_refresh", sessionData.refresh_token, { maxAge: 30 * 86400, isHttps });
    }

    await logSecurityEvent(env, {
      user_id: userId,
      event_type: "account_created",
      ip: clientIp,
      ua: userAgent,
    });

    const profRes = await sbAdminFetch(
      env,
      `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=*&limit=1`
    );
    const profile = Array.isArray(profRes.data) ? profRes.data[0] : null;

    return res.status(200).json({
      ok: true,
      user: mapProfile(profile),
      session: {
        access_token: sessionData.access_token,
        refresh_token: sessionData.refresh_token,
        expires_at: sessionData.expires_at,
      },
    });
  }

  // ------------------------------------------------------------------
  // 5. SECURE LOGIN (Brute-force protection, suspicious check, HttpOnly cookies)
  // ------------------------------------------------------------------
  if (action === "login" && req.method === "POST") {
    if (isIpRateLimited(`login:${clientIp}`, 25, 300_000)) {
      return res.status(429).json({
        ok: false,
        message: "Too many login attempts. Please wait a few minutes.",
      });
    }

    const rawIdentifier = String(req.body?.identifier || req.body?.email || "").trim();
    const password = String(req.body?.password || "");
    const rememberMe = req.body?.rememberMe !== false;

    if (!rawIdentifier || !password) {
      return res.status(400).json({ ok: false, message: "Email/Phone and password are required." });
    }

    const attemptKey = sha256(`${clientIp}:${rawIdentifier.toLowerCase()}`);
    if (env.serviceRoleKey) {
      const lockCheck = await sbAdminFetch(
        env,
        `/rest/v1/login_attempts?attempt_key=eq.${encodeURIComponent(attemptKey)}&select=*&limit=1`
      );
      const lockRow = Array.isArray(lockCheck.data) ? lockCheck.data[0] : null;
      if (lockRow?.locked_until && new Date(lockRow.locked_until).getTime() > Date.now()) {
        const mins = Math.max(1, Math.ceil((new Date(lockRow.locked_until).getTime() - Date.now()) / 60_000));
        return res.status(429).json({
          ok: false,
          message: `Too many failed attempts. Try again in ${mins} minute(s).`,
        });
      }
    }

    let loginEmail = rawIdentifier.toLowerCase();
    if (!rawIdentifier.includes("@")) {
      const cleanDigits = rawIdentifier.replace(/\D/g, "");
      if (cleanDigits.length < 6) {
        return res.status(401).json({ ok: false, message: "Invalid credentials." });
      }
      const rpcResp = await fetch(`${env.supabaseUrl}/rest/v1/rpc/get_email_by_phone`, {
        method: "POST",
        headers: {
          apikey: env.supabaseAnonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_phone: cleanDigits }),
      });
      const resolved = await rpcResp.json().catch(() => null);
      if (typeof resolved === "string" && resolved.includes("@")) {
        loginEmail = resolved.toLowerCase();
      } else {
        // Generic error without revealing phone/email existence
        return res.status(401).json({ ok: false, message: "Invalid credentials." });
      }
    }

    const tokenResp = await fetch(`${env.supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: env.supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: loginEmail, password }),
    });
    const sessionData = await tokenResp.json().catch(() => null);

    if (!tokenResp.ok || !sessionData?.user?.id || !sessionData?.access_token) {
      if (env.serviceRoleKey) {
        const existingLock = await sbAdminFetch(
          env,
          `/rest/v1/login_attempts?attempt_key=eq.${encodeURIComponent(attemptKey)}&select=failed_count&limit=1`
        );
        const prevCount = existingLock.data?.[0]?.failed_count || 0;
        const nextCount = prevCount + 1;
        const lockedUntil =
          nextCount >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
        await sbAdminFetch(env, "/rest/v1/login_attempts", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({
            attempt_key: attemptKey,
            failed_count: nextCount,
            last_failed_at: new Date().toISOString(),
            locked_until: lockedUntil,
          }),
        });
      }
      return res.status(401).json({ ok: false, message: "Invalid email/phone or password." });
    }

    const userId = sessionData.user.id;
    const profRes = await fetch(
      `${env.supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=*&limit=1`,
      {
        headers: {
          apikey: env.supabaseAnonKey,
          Authorization: `Bearer ${sessionData.access_token}`,
        },
      }
    );
    const profRows = await profRes.json().catch(() => []);
    const profile = Array.isArray(profRows) ? profRows[0] : null;
    if (!profile || profile.status === "banned") {
      return res.status(403).json({
        ok: false,
        message: "This account is not active.",
      });
    }

    // Clear failed login attempts on success
    if (env.serviceRoleKey) {
      await sbAdminFetch(
        env,
        `/rest/v1/login_attempts?attempt_key=eq.${encodeURIComponent(attemptKey)}`,
        { method: "DELETE" }
      );

      // Suspicious login check (unseen IP + User-Agent when user already has prior sessions)
      const prevSessions = await sbAdminFetch(
        env,
        `/rest/v1/user_sessions?user_id=eq.${encodeURIComponent(userId)}&select=ip_address,user_agent&limit=10`
      );
      const history = Array.isArray(prevSessions.data) ? prevSessions.data : [];
      const isKnownDevice =
        history.length === 0 ||
        history.some((s) => s.ip_address === clientIp && s.user_agent === userAgent);

      const ttlDays = rememberMe ? 30 : 1;
      const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60_000).toISOString();
      const sessInsert = await sbAdminFetch(env, "/rest/v1/user_sessions", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: userId,
          refresh_token_hash: sha256(sessionData.refresh_token),
          remember_me: rememberMe,
          user_agent: userAgent,
          ip_address: clientIp,
          expires_at: expiresAt,
        }),
      });
      const sessionRow = Array.isArray(sessInsert.data) ? sessInsert.data[0] : null;

      if (sessionRow?.id && sessionData.refresh_token) {
        const cookieOpts = rememberMe ? { maxAge: 30 * 86400, isHttps } : { isHttps };
        appendCookie(res, "lg_sid", sessionRow.id, cookieOpts);
        appendCookie(res, "lg_refresh", sessionData.refresh_token, cookieOpts);
      }

      await logSecurityEvent(env, {
        user_id: userId,
        event_type: isKnownDevice ? "login_success" : "suspicious_login",
        ip: clientIp,
        ua: userAgent,
        metadata: { remember_me: rememberMe },
      });

      if (!isKnownDevice && (env.resendKey || env.brevoKey)) {
        sendBrandedEmail(env, {
          to: profile.email,
          subject: "New sign-in detected on your LikeGram account",
          heading: "New Device Sign-In Alert",
          bodyHtml: `<p>Your LikeGram account was just signed in from a new browser or location.</p><p><strong>IP:</strong> ${clientIp}<br/><strong>Device:</strong> ${userAgent.slice(0, 120)}</p><p>If this wasn't you, reset your password and log out from all devices immediately.</p>`,
          ctaText: "Review Account Security",
          ctaUrl: `${env.appUrl}/dashboard`,
        }).catch(() => {});
      }
    } else if (sessionData.refresh_token) {
      const cookieOpts = rememberMe ? { maxAge: 30 * 86400, isHttps } : { isHttps };
      appendCookie(res, "lg_refresh", sessionData.refresh_token, cookieOpts);
    }

    return res.status(200).json({
      ok: true,
      user: mapProfile(profile),
      session: {
        access_token: sessionData.access_token,
        refresh_token: sessionData.refresh_token,
        expires_at: sessionData.expires_at,
      },
    });
  }

  // ------------------------------------------------------------------
  // 6. PERSISTENT SESSION RESTORE + REFRESH TOKEN ROTATION
  // ------------------------------------------------------------------
  if (action === "session" && req.method === "GET") {
    const cookies = parseCookies(req);
    const sid = cookies.lg_sid;
    const refreshToken = cookies.lg_refresh;
    if (!refreshToken) {
      return res.status(401).json({ ok: false, message: "No active session." });
    }

    let rememberMe = true;
    if (env.serviceRoleKey && sid) {
      const sessRes = await sbAdminFetch(
        env,
        `/rest/v1/user_sessions?id=eq.${encodeURIComponent(sid)}&select=*&limit=1`
      );
      const sessRow = Array.isArray(sessRes.data) ? sessRes.data[0] : null;
      if (
        !sessRow ||
        sessRow.revoked_at ||
        new Date(sessRow.expires_at).getTime() <= Date.now() ||
        sessRow.refresh_token_hash !== sha256(refreshToken)
      ) {
        clearAuthCookies(res, isHttps);
        return res.status(401).json({ ok: false, message: "Session expired or revoked." });
      }
      rememberMe = Boolean(sessRow.remember_me);
    }

    // Rotate refresh token with Supabase Auth
    const rotResp = await fetch(`${env.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        apikey: env.supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const rotData = await rotResp.json().catch(() => null);
    if (!rotResp.ok || !rotData?.access_token || !rotData?.user?.id) {
      clearAuthCookies(res, isHttps);
      return res.status(401).json({ ok: false, message: "Session expired." });
    }

    if (env.serviceRoleKey && sid && rotData.refresh_token) {
      await sbAdminFetch(env, `/rest/v1/user_sessions?id=eq.${encodeURIComponent(sid)}`, {
        method: "PATCH",
        body: JSON.stringify({
          refresh_token_hash: sha256(rotData.refresh_token),
          last_seen_at: new Date().toISOString(),
        }),
      });
    }
    if (rotData.refresh_token) {
      const cookieOpts = rememberMe ? { maxAge: 30 * 86400, isHttps } : { isHttps };
      appendCookie(res, "lg_refresh", rotData.refresh_token, cookieOpts);
    }

    const profRes = await fetch(
      `${env.supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(rotData.user.id)}&select=*&limit=1`,
      {
        headers: {
          apikey: env.supabaseAnonKey,
          Authorization: `Bearer ${rotData.access_token}`,
        },
      }
    );
    const profRows = await profRes.json().catch(() => []);
    const profile = Array.isArray(profRows) ? profRows[0] : null;
    if (!profile || profile.status === "banned") {
      clearAuthCookies(res, isHttps);
      return res.status(403).json({ ok: false, message: "Account suspended." });
    }

    return res.status(200).json({
      ok: true,
      user: mapProfile(profile),
      session: {
        access_token: rotData.access_token,
        refresh_token: rotData.refresh_token,
        expires_at: rotData.expires_at,
      },
    });
  }

  // ------------------------------------------------------------------
  // 7. LOGOUT & LOGOUT FROM ALL DEVICES
  // ------------------------------------------------------------------
  if ((action === "logout" || action === "logout-all") && req.method === "POST") {
    const cookies = parseCookies(req);
    const sid = cookies.lg_sid;
    const authHeader = req.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (action === "logout-all") {
      if (!bearer) {
        return res.status(401).json({ ok: false, message: "Unauthorized" });
      }
      const userResp = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${bearer}`, apikey: env.supabaseAnonKey },
      });
      const authUser = await userResp.json().catch(() => null);
      if (!userResp.ok || !authUser?.id) {
        return res.status(401).json({ ok: false, message: "Invalid session" });
      }

      if (env.serviceRoleKey) {
        await sbAdminFetch(
          env,
          `/rest/v1/user_sessions?user_id=eq.${encodeURIComponent(authUser.id)}&revoked_at=is.null`,
          {
            method: "PATCH",
            body: JSON.stringify({ revoked_at: new Date().toISOString() }),
          }
        );
        await logSecurityEvent(env, {
          user_id: authUser.id,
          event_type: "logout_all_devices",
          ip: clientIp,
          ua: userAgent,
        });
      }

      await fetch(`${env.supabaseUrl}/auth/v1/logout?scope=global`, {
        method: "POST",
        headers: { Authorization: `Bearer ${bearer}`, apikey: env.supabaseAnonKey },
      }).catch(() => {});

      clearAuthCookies(res, isHttps);
      return res.status(200).json({ ok: true, message: "Signed out from all devices." });
    }

    if (env.serviceRoleKey && sid) {
      await sbAdminFetch(env, `/rest/v1/user_sessions?id=eq.${encodeURIComponent(sid)}`, {
        method: "PATCH",
        body: JSON.stringify({ revoked_at: new Date().toISOString() }),
      });
    }
    clearAuthCookies(res, isHttps);
    return res.status(200).json({ ok: true });
  }

  // ------------------------------------------------------------------
  // 8. FORGOT PASSWORD & RESET PASSWORD (never leaks email existence)
  // ------------------------------------------------------------------
  if (action === "forgot-password" && req.method === "POST") {
    if (isIpRateLimited(`forgot:${clientIp}`, 10, 300_000)) {
      return res.status(429).json({ ok: false, message: "Too many requests. Please wait." });
    }
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ ok: false, message: "Please enter a valid email address." });
    }

    const genericSuccess = {
      ok: true,
      message: "If an account exists for that email, a password reset link has been sent.",
    };

    if (!env.serviceRoleKey || (!env.resendKey && !env.brevoKey)) {
      // Fall back to Supabase built-in recovery email without revealing existence
      await fetch(`${env.supabaseUrl}/auth/v1/recover`, {
        method: "POST",
        headers: { apikey: env.supabaseAnonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }).catch(() => {});
      return res.status(200).json(genericSuccess);
    }

    const profRes = await sbAdminFetch(
      env,
      `/rest/v1/profiles?email=ilike.${encodeURIComponent(email)}&status=eq.active&select=id,email&limit=1`
    );
    const prof = Array.isArray(profRes.data) ? profRes.data[0] : null;
    if (prof?.id) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      await sbAdminFetch(env, "/rest/v1/password_resets", {
        method: "POST",
        body: JSON.stringify({
          user_id: prof.id,
          email: prof.email,
          token_hash: sha256(rawToken),
          expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
          ip_address: clientIp,
        }),
      });
      const resetUrl = `${env.appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await sendBrandedEmail(env, {
        to: prof.email,
        subject: "Reset your LikeGram password",
        heading: "Password Reset Request",
        bodyHtml: `<p>We received a request to reset your LikeGram password. Click below to create a new password. This link expires in <strong>15 minutes</strong>.</p>`,
        ctaText: "Reset Password",
        ctaUrl: resetUrl,
      }).catch(() => {});
    }

    return res.status(200).json(genericSuccess);
  }

  if (action === "reset-password" && req.method === "POST") {
    if (!env.serviceRoleKey) {
      return res.status(500).json({ ok: false, message: "Server configuration incomplete." });
    }
    const token = String(req.body?.token || "").trim();
    const newPassword = String(req.body?.newPassword || "");
    if (!token) {
      return res.status(400).json({ ok: false, message: "Missing password reset token." });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        ok: false,
        message: "Password must be at least 8 characters with uppercase, lowercase, number, and symbol.",
      });
    }

    const tokenHash = sha256(token);
    const lookup = await sbAdminFetch(
      env,
      `/rest/v1/password_resets?token_hash=eq.${encodeURIComponent(tokenHash)}&select=*&limit=1`
    );
    const row = Array.isArray(lookup.data) ? lookup.data[0] : null;
    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      return res.status(400).json({ ok: false, message: "This reset link is invalid or has expired." });
    }

    const upd = await sbAdminFetch(env, `/auth/v1/admin/users/${encodeURIComponent(row.user_id)}`, {
      method: "PUT",
      body: JSON.stringify({ password: newPassword }),
    });
    if (!upd.ok) {
      return res.status(500).json({ ok: false, message: "Could not update password." });
    }

    await sbAdminFetch(env, `/rest/v1/password_resets?id=eq.${row.id}`, {
      method: "PATCH",
      body: JSON.stringify({ used_at: new Date().toISOString() }),
    });
    await sbAdminFetch(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(row.user_id)}`, {
      method: "PATCH",
      body: JSON.stringify({ password_updated_at: new Date().toISOString() }),
    });
    // Revoke all existing sessions after password reset
    await sbAdminFetch(
      env,
      `/rest/v1/user_sessions?user_id=eq.${encodeURIComponent(row.user_id)}&revoked_at=is.null`,
      {
        method: "PATCH",
        body: JSON.stringify({ revoked_at: new Date().toISOString() }),
      }
    );
    await logSecurityEvent(env, {
      user_id: row.user_id,
      event_type: "password_reset",
      ip: clientIp,
      ua: userAgent,
    });

    clearAuthCookies(res, isHttps);
    return res.status(200).json({ ok: true, message: "Password reset successful! You can now sign in." });
  }

  // ------------------------------------------------------------------
  // 9. AUTHENTICATED CHANGE PASSWORD
  // ------------------------------------------------------------------
  if (action === "change-password" && req.method === "POST") {
    const authHeader = req.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!bearer) return res.status(401).json({ ok: false, message: "Unauthorized" });

    const userResp = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${bearer}`, apikey: env.supabaseAnonKey },
    });
    const authUser = await userResp.json().catch(() => null);
    if (!userResp.ok || !authUser?.id || !authUser?.email) {
      return res.status(401).json({ ok: false, message: "Invalid session." });
    }

    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");
    if (!currentPassword) {
      return res.status(400).json({ ok: false, message: "Current password is required." });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        ok: false,
        message: "New password must be at least 8 characters with uppercase, lowercase, number, and symbol.",
      });
    }

    // Verify current password before changing
    const checkCurrent = await fetch(`${env.supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: env.supabaseAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: authUser.email, password: currentPassword }),
    });
    if (!checkCurrent.ok) {
      return res.status(401).json({ ok: false, message: "Current password is incorrect." });
    }

    const upd = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${bearer}`,
        apikey: env.supabaseAnonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ password: newPassword }),
    });
    if (!upd.ok) {
      return res.status(400).json({ ok: false, message: "Could not change password." });
    }

    if (env.serviceRoleKey) {
      await sbAdminFetch(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ password_updated_at: new Date().toISOString() }),
      });
      await logSecurityEvent(env, {
        user_id: authUser.id,
        event_type: "password_changed",
        ip: clientIp,
        ua: userAgent,
      });
    }

    return res.status(200).json({ ok: true, message: "Password updated successfully!" });
  }

  // ------------------------------------------------------------------
  // 10. AUTHENTICATED PROFILE MEDIA UPLOAD (Avatar / Cover)
  // ------------------------------------------------------------------
  if (action === "upload-profile-media" && req.method === "POST") {
    if (isIpRateLimited(`upmedia:${clientIp}`, 30, 300_000)) {
      return res.status(429).json({ ok: false, message: "Too many uploads. Please wait a moment." });
    }
    if (!env.serviceRoleKey) {
      return res.status(500).json({ ok: false, message: "Server storage configuration missing." });
    }

    const authCtx = await resolveAuthenticatedUser(req, res, env, isHttps);
    if (!authCtx?.userId) {
      return res.status(401).json({ ok: false, message: "Session expired. Please sign in again." });
    }

    const imageDataUrl = req.body?.imageDataUrl;
    const kind = req.body?.kind === "cover" ? "cover" : "avatar";
    const previousUrl = String(req.body?.previousUrl || "");
    const saveToProfile = Boolean(req.body?.saveToProfile);

    const up = await uploadImageDataUrlToReelsStorage(env, authCtx.userId, imageDataUrl, kind);
    if (!up.ok) {
      return res.status(400).json({ ok: false, message: up.message });
    }

    let updatedUser = null;
    if (saveToProfile) {
      const patchBody = {
        profile_completed: true,
        [kind === "cover" ? "cover_pic" : "profile_pic"]: up.url,
      };
      const updRes = await sbAdminFetch(
        env,
        `/rest/v1/profiles?id=eq.${encodeURIComponent(authCtx.userId)}`,
        {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(patchBody),
        }
      );
      if (!updRes.ok) {
        return res.status(500).json({ ok: false, message: "Image uploaded but could not save to profile." });
      }
      const row = Array.isArray(updRes.data) ? updRes.data[0] : null;
      updatedUser = row ? mapProfile(row) : null;
    }

    // Extract previous user-owned storage path for safe non-blocking cleanup
    let previousStoragePath = null;
    const marker = "/storage/v1/object/public/reels/";
    const idx = previousUrl.indexOf(marker);
    if (idx !== -1) {
      const candidate = previousUrl.slice(idx + marker.length).split("?")[0];
      if (candidate.startsWith(`profiles/${authCtx.userId}/`)) {
        previousStoragePath = candidate;
        if (saveToProfile) {
          fetch(`${env.supabaseUrl}/storage/v1/object/reels/${candidate}`, {
            method: "DELETE",
            headers: {
              apikey: env.serviceRoleKey,
              Authorization: `Bearer ${env.serviceRoleKey}`,
            },
          }).catch(() => {});
        }
      }
    }

    return res.status(200).json({
      ok: true,
      url: up.url,
      previousStoragePath,
      user: updatedUser,
      session: authCtx.freshSession,
    });
  }

  // ------------------------------------------------------------------
  // 11. AUTHENTICATED PROFILE UPDATE (Safely saves fields + optional data URL upload)
  // ------------------------------------------------------------------
  if (action === "update-profile" && req.method === "POST") {
    if (!env.serviceRoleKey) {
      return res.status(500).json({ ok: false, message: "Server configuration missing." });
    }

    const authCtx = await resolveAuthenticatedUser(req, res, env, isHttps);
    if (!authCtx?.userId) {
      return res.status(401).json({ ok: false, message: "Session expired. Please sign in again." });
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updates = { profile_completed: true };
    const allowedFields = [
      "first_name",
      "last_name",
      "bio",
      "dob",
      "phone",
      "profile_pic",
      "cover_pic",
      "work",
      "location",
      "hometown",
      "interests",
    ];
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    // Never store raw base64 images directly in public.profiles
    for (const mediaField of ["profile_pic", "cover_pic"]) {
      const val = updates[mediaField];
      if (typeof val === "string" && val.startsWith("data:image/")) {
        const up = await uploadImageDataUrlToReelsStorage(
          env,
          authCtx.userId,
          val,
          mediaField === "cover_pic" ? "cover" : "avatar"
        );
        if (!up.ok) {
          return res.status(400).json({ ok: false, message: up.message });
        }
        updates[mediaField] = up.url;
      }
    }

    const updRes = await sbAdminFetch(
      env,
      `/rest/v1/profiles?id=eq.${encodeURIComponent(authCtx.userId)}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(updates),
      }
    );
    if (!updRes.ok) {
      return res.status(400).json({
        ok: false,
        message: updRes.data?.message || "Could not update profile.",
      });
    }
    const row = Array.isArray(updRes.data) ? updRes.data[0] : null;
    if (!row) {
      return res.status(404).json({ ok: false, message: "Profile not found." });
    }

    return res.status(200).json({
      ok: true,
      user: mapProfile(row),
      session: authCtx.freshSession,
    });
  }

  return res.status(400).json({ ok: false, message: "Unsupported auth action." });
}
