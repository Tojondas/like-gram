export function isUserOnline(person, onlineIds) {
  if (!person) return false;
  if (onlineIds && onlineIds.has(String(person.user_id))) return true;
  if (person.last_seen) {
    const diffMs = Date.now() - new Date(person.last_seen).getTime();
    if (!Number.isNaN(diffMs) && diffMs < 90 * 1000) return true;
  }
  return false;
}

export function formatLastSeen(person, onlineIds) {
  if (isUserOnline(person, onlineIds)) return "Active now";
  if (!person?.last_seen) return "Offline";
  const ts = new Date(person.last_seen).getTime();
  if (Number.isNaN(ts)) return "Offline";
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Active just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Last seen ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Last seen ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `Last seen ${days}d ago`;
  return `Last seen ${new Date(ts).toLocaleDateString()}`;
}
