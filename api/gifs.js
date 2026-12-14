// Vercel Serverless Function: /api/gifs
// Fetches trending or searched global GIFs and Stickers via GIPHY or KLIPY API.
// Protected by Supabase JWT verification and per-IP rate limiting.

const rateLimits = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 45;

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

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, message: "Method not allowed", items: [] });
  }

  const clientIp =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";

  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      ok: false,
      message: "Too many GIF searches. Please wait a minute.",
      items: [],
    });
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

  if (supabaseUrl && supabaseAnonKey) {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return res.status(401).json({ ok: false, message: "Unauthorized", items: [] });
    }
    try {
      const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey,
        },
      });
      if (!userResp.ok) {
        return res.status(401).json({ ok: false, message: "Invalid session", items: [] });
      }
    } catch {
      return res.status(401).json({ ok: false, message: "Auth check failed", items: [] });
    }
  }

  const query = String(req.query?.q || "").trim();
  const kind = req.query?.type === "stickers" ? "stickers" : "gifs";
  const limit = Math.min(24, Math.max(8, Number(req.query?.limit) || 18));

  const giphyKey = (process.env.GIPHY_API_KEY || "").trim();
  const klipyKey = (process.env.KLIPY_API_KEY || "").trim();

  if (giphyKey) {
    try {
      const endpoint = query ? "search" : "trending";
      const params = new URLSearchParams({
        api_key: giphyKey,
        limit: String(limit),
        rating: "pg",
      });
      if (query) params.set("q", query);
      const url = `https://api.giphy.com/v1/${kind}/${endpoint}?${params.toString()}`;
      const resp = await fetch(url);
      if (!resp.ok) {
        return res.status(502).json({
          ok: false,
          message: `GIPHY error (${resp.status})`,
          items: [],
        });
      }
      const json = await resp.json();
      const items = (json?.data || [])
        .map((g) => ({
          id: String(g.id),
          title: g.title || (kind === "stickers" ? "Sticker" : "GIF"),
          previewUrl:
            g.images?.fixed_width_small?.url ||
            g.images?.fixed_width?.url ||
            g.images?.original?.url ||
            "",
          url: g.images?.fixed_width?.url || g.images?.original?.url || "",
        }))
        .filter((item) => item.url);
      return res.status(200).json({ ok: true, provider: "giphy", items });
    } catch {
      return res.status(502).json({ ok: false, message: "GIPHY fetch failed", items: [] });
    }
  }

  if (klipyKey) {
    try {
      const endpoint = query ? "search" : "trending";
      const params = new URLSearchParams({
        key: klipyKey,
        limit: String(limit),
        contentfilter: "low",
        media_filter: "gif,tinygif",
      });
      if (query) params.set("q", query);
      const url = `https://api.klipy.com/v2/${endpoint}?${params.toString()}`;
      const resp = await fetch(url);
      if (!resp.ok) {
        return res.status(502).json({
          ok: false,
          message: `KLIPY error (${resp.status})`,
          items: [],
        });
      }
      const json = await resp.json();
      const items = (json?.results || [])
        .map((g) => ({
          id: String(g.id || Math.random()),
          title: g.content_description || g.title || "GIF",
          previewUrl:
            g.media_formats?.tinygif?.url ||
            g.media_formats?.gif?.url ||
            "",
          url: g.media_formats?.gif?.url || g.media_formats?.tinygif?.url || "",
        }))
        .filter((item) => item.url);
      return res.status(200).json({ ok: true, provider: "klipy", items });
    } catch {
      return res.status(502).json({ ok: false, message: "KLIPY fetch failed", items: [] });
    }
  }

  return res.status(200).json({
    ok: false,
    needsKey: true,
    message: "Add GIPHY_API_KEY or KLIPY_API_KEY in Vercel to enable global search.",
    items: [],
  });
}
