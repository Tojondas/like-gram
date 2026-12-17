// Vercel Serverless Function: /api/turn-credentials
// Serves STUN servers and ephemeral TURN credentials from server-side environment variables.
// Protected by Supabase JWT verification and per-IP rate limiting.

const rateLimits = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 15;

function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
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

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const clientIp =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";

  if (isRateLimited(clientIp)) {
    return res.status(429).json({ error: "Too many requests. Please wait a minute." });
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
    return res.status(500).json({ error: "Server auth configuration missing" });
  }

  // Verify caller's Supabase JWT or fall back to HttpOnly refresh cookie session
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  let authenticated = false;

  if (token && token !== "supabase-session") {
    try {
      const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey,
        },
      });
      if (userResp.ok) {
        const authUser = await userResp.json().catch(() => null);
        if (authUser?.id) authenticated = true;
      }
    } catch {
      // Fall back to HttpOnly cookie verification below
    }
  }

  if (!authenticated) {
    const cookies = parseCookies(req);
    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    const sid = cookies.lg_sid;
    const refreshToken = cookies.lg_refresh;

    if (sid && refreshToken && serviceRoleKey) {
      try {
        const sessResp = await fetch(
          `${supabaseUrl}/rest/v1/user_sessions?id=eq.${encodeURIComponent(sid)}&select=id,revoked_at,expires_at&limit=1`,
          {
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
          }
        );
        const rows = await sessResp.json().catch(() => []);
        const row = Array.isArray(rows) ? rows[0] : null;
        if (row && !row.revoked_at && new Date(row.expires_at).getTime() > Date.now()) {
          authenticated = true;
        }
      } catch {
        // Ignore and reject as 401 below
      }
    }
  }

  if (!authenticated) {
    return res.status(401).json({ error: "Unauthorized: authentication required" });
  }

  const iceServers = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ];

  // Option A: Ephemeral TURN credentials via Metered API (if METERED_DOMAIN & METERED_SECRET_KEY are set)
  const rawDomain = (process.env.METERED_DOMAIN || "").trim();
  const meteredDomain = rawDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const meteredSecret = (process.env.METERED_SECRET_KEY || "").trim();
  let turnError = "";
  if (meteredDomain && meteredSecret) {
    try {
      const resp = await fetch(
        `https://${meteredDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredSecret)}`
      );
      if (resp.ok) {
        const turnServers = await resp.json();
        if (Array.isArray(turnServers) && turnServers.length > 0) {
          return res.status(200).json({
            hasTurn: true,
            provider: "metered",
            iceServers: [...iceServers, ...turnServers],
          });
        }
        turnError = "Metered returned empty ICE list";
      } else {
        turnError = `Metered API HTTP ${resp.status}`;
        console.error("[turn-credentials] Metered API returned status:", resp.status);
      }
    } catch (err) {
      turnError = err?.message || "Metered fetch failed";
      console.error("[turn-credentials] Metered fetch failed:", turnError);
    }
  } else {
    turnError = "METERED_DOMAIN or METERED_SECRET_KEY not configured";
  }

  // Option B: Static server-side TURN env vars (TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL)
  const turnUrls = process.env.TURN_URLS;
  const turnUsername = process.env.TURN_USERNAME;
  const turnCredential = process.env.TURN_CREDENTIAL;
  if (turnUrls && turnUsername && turnCredential) {
    const urls = turnUrls
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      iceServers.push({
        urls,
        username: turnUsername,
        credential: turnCredential,
      });
      return res.status(200).json({ hasTurn: true, iceServers });
    }
  }

  return res.status(200).json({ hasTurn: false, turnError, iceServers });
}
