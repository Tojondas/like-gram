// Vercel Serverless Function: /api/turn-credentials
// Serves STUN servers and optional TURN credentials from server-side environment variables
// so private TURN credentials are never exposed in frontend source code.

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");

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
  if (meteredDomain && meteredSecret) {
    try {
      const resp = await fetch(
        `https://${meteredDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredSecret)}`
      );
      if (resp.ok) {
        const turnServers = await resp.json();
        if (Array.isArray(turnServers) && turnServers.length > 0) {
          return res.status(200).json({ iceServers: [...iceServers, ...turnServers] });
        }
      } else {
        console.error("[turn-credentials] Metered API returned status:", resp.status);
      }
    } catch (err) {
      console.error("[turn-credentials] Metered fetch failed:", err?.message || err);
    }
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
    }
  }

  return res.status(200).json({ iceServers });
}
