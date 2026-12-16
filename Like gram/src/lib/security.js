// Security utilities for URL sanitization and safe client-side checks.

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;
const SAFE_DATA_VIDEO_RE = /^data:video\/(mp4|webm|ogg|quicktime);base64,[a-zA-Z0-9+/=]+$/i;
const SAFE_DATA_AUDIO_RE =
  /^data:audio\/(webm|ogg|mp4|mpeg|aac|wav|m4a)(?:;\s*codecs=[a-zA-Z0-9.,_-]+)?;base64,[a-zA-Z0-9+/=]+$/i;
const SAFE_DATA_DOC_RE = /^data:application\/pdf;base64,[a-zA-Z0-9+/=]+$/i;

/**
 * Validates user-supplied media URLs to prevent javascript:/data:text/html XSS vectors.
 * Allows https://, http://, relative / paths, blob: (local previews), and safe base64 media data URLs.
 */
export function sanitizeMediaUrl(url, fallback = "") {
  if (typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }

  if (
    SAFE_DATA_IMAGE_RE.test(trimmed) ||
    SAFE_DATA_VIDEO_RE.test(trimmed) ||
    SAFE_DATA_AUDIO_RE.test(trimmed) ||
    SAFE_DATA_DOC_RE.test(trimmed)
  ) {
    return trimmed;
  }

  return fallback;
}
