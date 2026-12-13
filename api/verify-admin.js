import crypto from "node:crypto";

// Rate limit map: IP -> { count, resetAt }
const attempts = new Map();
const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 10;

function isRateLimited(ip) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  const clientIp =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";

  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      ok: false,
      message: "Too many admin verification attempts. Please wait 1 minute.",
    });
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return res.status(401).json({ ok: false, message: "Unauthorized: missing token" });
  }

  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ ok: false, message: "Server auth configuration missing" });
  }

  try {
    // 1. Verify Supabase JWT
    const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
      },
    });
    if (!userResp.ok) {
      return res.status(401).json({ ok: false, message: "Invalid or expired session" });
    }
    const authUser = await userResp.json();
    if (!authUser?.id) {
      return res.status(401).json({ ok: false, message: "Invalid session user" });
    }

    // 2. Verify database role === 'admin' and status === 'active' via Postgres RLS
    const profResp = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}&select=role,status`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey,
        },
      }
    );
    if (!profResp.ok) {
      return res.status(403).json({ ok: false, message: "Could not verify admin profile" });
    }
    const profiles = await profResp.json();
    const profile = Array.isArray(profiles) ? profiles[0] : null;
    if (!profile || profile.role !== "admin" || profile.status !== "active") {
      return res.status(403).json({ ok: false, message: "Access Denied: Administrator role required" });
    }

    // 3. Verify optional server-only ADMIN_PASSCODE (never exposed to frontend)
    const serverPasscode = (process.env.ADMIN_PASSCODE || "").trim();
    if (serverPasscode) {
      const provided = (req.body?.passcode || "").trim();
      if (!safeEqual(provided, serverPasscode)) {
        return res.status(403).json({ ok: false, message: "Invalid Admin Security Key" });
      }
    }

    return res.status(200).json({ ok: true, user_id: authUser.id });
  } catch {
    return res.status(500).json({ ok: false, message: "Admin verification error" });
  }
}
