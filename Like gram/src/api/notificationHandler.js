import { supabase, isSupabaseConfigured, getFastUserId } from "../lib/supabase";

const LOCAL_NOTIF_KEY = "likegram_local_notifications";

export async function getNotificationsCall() {
  if (!isSupabaseConfigured || !supabase) {
    try {
      const list = JSON.parse(localStorage.getItem(LOCAL_NOTIF_KEY) || "[]");
      return { status: true, notifications: list };
    } catch {
      return { status: true, notifications: [] };
    }
  }

  const uid = await getFastUserId();
  if (!uid) return { status: false, notifications: [] };

  const { data, error } = await supabase
    .from("notifications")
    .select(
      `
      *,
      actor:profiles!notifications_actor_id_fkey (id, first_name, last_name, profile_pic)
    `
    )
    .eq("user_id", uid)
    .order("id", { ascending: false })
    .limit(40);

  if (error) return { status: false, notifications: [] };

  const formatted = (data || []).map((n) => ({
    id: n.id,
    dbId: n.id,
    type: n.type,
    actor_id: n.actor_id,
    actor: n.actor
      ? `${n.actor.first_name} ${n.actor.last_name}`.trim()
      : "Someone",
    text: n.message,
    time: new Date(n.created_at).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    unread: !n.is_read,
    avatar:
      n.actor?.profile_pic ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(
        n.actor?.first_name || "U"
      )}&background=dbeafe&color=0866ff&bold=true&size=128`,
  }));

  return { status: true, notifications: formatted };
}

export async function createNotificationCall({
  user_id,
  type = "general",
  message,
  reference_id = null,
}) {
  if (!user_id || !message) return;
  if (!isSupabaseConfigured || !supabase) return;

  try {
    const actorId = await getFastUserId();
    if (!actorId || String(actorId) === String(user_id)) return;

    await supabase.from("notifications").insert({
      user_id,
      actor_id: actorId,
      type,
      message,
      reference_id: reference_id ? String(reference_id) : null,
      is_read: false,
    });
  } catch {
    // Ignore if notifications table is not yet created
  }
}

export async function markNotificationReadCall(notifId) {
  if (!notifId || !isSupabaseConfigured || !supabase) return;
  try {
    const uid = await getFastUserId();
    if (!uid) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notifId)
      .eq("user_id", uid);
  } catch {
    // Ignore errors
  }
}

export async function markAllNotificationsReadCall() {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const uid = await getFastUserId();
    if (!uid) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", uid)
      .eq("is_read", false);
  } catch {
    // Ignore errors
  }
}

export async function clearAllNotificationsCall() {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const uid = await getFastUserId();
    if (!uid) return;
    await supabase.from("notifications").delete().eq("user_id", uid);
  } catch {
    // Ignore errors
  }
}
