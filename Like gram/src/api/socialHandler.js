import { supabase, isSupabaseConfigured, getFastUserId } from "../lib/supabase";
import { localStore } from "../lib/localStore";
import { createNotificationCall } from "./notificationHandler";

export async function getPeopleAndRequests() {
  if (!isSupabaseConfigured) {
    return localStore.getPeopleAndRequests();
  }

  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("*")
    .neq("id", uid)
    .eq("status", "active");

  if (error) return { status: false, message: error.message };

  const { data: requests } = await supabase
    .from("friend_requests")
    .select("*")
    .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`);

  const { data: blocks } = await supabase
    .from("blocked_users")
    .select("*")
    .or(`blocker_id.eq.${uid},blocked_id.eq.${uid}`);

  const blockedByMe = new Set(
    (blocks || []).filter((b) => b.blocker_id === uid).map((b) => b.blocked_id)
  );
  const blockedMe = new Set(
    (blocks || []).filter((b) => b.blocked_id === uid).map((b) => b.blocker_id)
  );

  const people = (profiles || [])
    .filter((u) => !blockedByMe.has(u.id) && !blockedMe.has(u.id))
    .map((u) => {
      const req = (requests || []).find(
        (r) =>
          (r.sender_id === uid && r.receiver_id === u.id) ||
          (r.sender_id === u.id && r.receiver_id === uid)
      );
      let relation = "none";
      if (req) {
        if (req.status === "accepted") relation = "friends";
        else if (req.status === "pending" && req.sender_id === uid) relation = "sent";
        else if (req.status === "pending" && req.receiver_id === uid) relation = "received";
      }
      return {
        user_id: u.id,
        first_name: u.first_name,
        last_name: u.last_name,
        email: u.email,
        bio: u.bio || "",
        dob: u.dob || "",
        work: u.work || "",
        location: u.location || "",
        hometown: u.hometown || "",
        interests: u.interests || "",
        cover_pic: u.cover_pic || "",
        created_at: u.created_at || null,
        last_seen: u.last_seen || null,
        profile_pic:
          u.profile_pic ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(
            `${u.first_name} ${u.last_name}`
          )}&background=dbeafe&color=1d4ed8&bold=true&size=128`,
        relation,
        request_id: req?.id || null,
      };
    });

  const blockedUsers = (profiles || [])
    .filter((u) => blockedByMe.has(u.id))
    .map((u) => ({
      user_id: u.id,
      first_name: u.first_name,
      last_name: u.last_name,
      email: u.email,
      profile_pic:
        u.profile_pic ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          `${u.first_name} ${u.last_name}`
        )}&background=dbeafe&color=1d4ed8&bold=true&size=128`,
    }));

  return { status: true, people, blockedUsers };
}

export async function blockUserCall(targetId) {
  if (!isSupabaseConfigured) {
    return localStore.blockUser(targetId);
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };
  const { error } = await supabase
    .from("blocked_users")
    .upsert({ blocker_id: uid, blocked_id: targetId });
  if (error) return { status: false, message: error.message };
  return { status: true };
}

export async function unblockUserCall(targetId) {
  if (!isSupabaseConfigured) {
    return localStore.unblockUser(targetId);
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };
  const { error } = await supabase
    .from("blocked_users")
    .delete()
    .eq("blocker_id", uid)
    .eq("blocked_id", targetId);
  if (error) return { status: false, message: error.message };
  return { status: true };
}

export async function sendFriendRequest(receiverId) {
  if (!isSupabaseConfigured) {
    return localStore.sendFriendRequest(receiverId);
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };
  if (String(uid) === String(receiverId)) {
    return { status: false, message: "You cannot send a friend request to yourself." };
  }

  const { data: existing } = await supabase
    .from("friend_requests")
    .select("*")
    .or(
      `and(sender_id.eq.${uid},receiver_id.eq.${receiverId}),and(sender_id.eq.${receiverId},receiver_id.eq.${uid})`
    )
    .maybeSingle();

  if (existing) {
    if (existing.status === "accepted") {
      return { status: false, message: "You are already friends!" };
    }
    if (existing.status === "pending" && existing.sender_id === receiverId) {
      const { error: accErr } = await supabase
        .from("friend_requests")
        .update({ status: "accepted" })
        .eq("id", existing.id);
      if (accErr) return { status: false, message: accErr.message };
      await createNotificationCall({
        user_id: receiverId,
        type: "friend_accepted",
        message: "accepted your friend request. You are now friends!",
        reference_id: existing.id,
      });
      return { status: true, autoAccepted: true };
    }
    if (existing.status === "pending" && existing.sender_id === uid) {
      return { status: false, message: "Friend request already sent." };
    }
  }

  const { data: inserted, error } = await supabase
    .from("friend_requests")
    .insert({
      sender_id: uid,
      receiver_id: receiverId,
      status: "pending",
    })
    .select("*")
    .single();
  if (error) return { status: false, message: error.message };

  await createNotificationCall({
    user_id: receiverId,
    type: "friend_request",
    message: "sent you a friend request.",
    reference_id: inserted?.id,
  });
  return { status: true, request: inserted };
}

export async function respondFriendRequest(requestId, action) {
  if (!isSupabaseConfigured) {
    return localStore.respondFriendRequest(
      requestId,
      action === "unfriend" ? "reject" : action
    );
  }
  if (action === "cancel" || action === "reject" || action === "unfriend") {
    const { error } = await supabase
      .from("friend_requests")
      .delete()
      .eq("id", requestId);
    if (error) return { status: false, message: error.message };
  } else if (action === "accept") {
    const { data: updated, error } = await supabase
      .from("friend_requests")
      .update({ status: "accepted" })
      .eq("id", requestId)
      .select("*")
      .single();
    if (error) return { status: false, message: error.message };
    if (updated?.sender_id) {
      await createNotificationCall({
        user_id: updated.sender_id,
        type: "friend_accepted",
        message: "accepted your friend request. You are now friends!",
        reference_id: updated.id,
      });
    }
  }
  return { status: true };
}

export async function getMessagesWith(peerId) {
  if (!isSupabaseConfigured) {
    return localStore.getMessages(peerId);
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${uid},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${uid})`
    )
    .order("id", { ascending: false })
    .limit(80);

  if (error) return { status: false, message: error.message };
  const visible = (data || [])
    .reverse()
    .filter((m) => !Array.isArray(m.deleted_for) || !m.deleted_for.includes(uid));
  return { status: true, messages: visible };
}

export async function sendMessageTo(receiverId, content, media = null) {
  const mediaPayload =
    media && media.url
      ? `__LG_MEDIA__::${JSON.stringify({
          type: media.type === "video" ? "video" : "image",
          url: media.url,
          caption: (media.caption || "").trim(),
        })}`
      : null;

  const finalContent = mediaPayload || (content || "").trim();
  if (!finalContent) return { status: false, message: "Message cannot be empty" };

  if (!isSupabaseConfigured) {
    return localStore.sendMessage(receiverId, finalContent);
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data, error } = await supabase
    .from("messages")
    .insert({ sender_id: uid, receiver_id: receiverId, content: finalContent })
    .select("*")
    .single();

  if (error) return { status: false, message: error.message };
  const notifPreview = mediaPayload
    ? media?.type === "video"
      ? "sent you a video"
      : "sent you a photo"
    : `sent you a message: "${finalContent.slice(0, 60)}"`;

  await createNotificationCall({
    user_id: receiverId,
    type: "message",
    message: notifPreview,
    reference_id: data?.id,
  });
  return { status: true, message: data };
}

export async function editMessageCall(messageId, newContent) {
  if (!isSupabaseConfigured || !supabase) {
    return { status: false, message: "Database not configured" };
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };
  const trimmed = (newContent || "").trim();
  if (!trimmed) return { status: false, message: "Message cannot be empty" };

  const { data, error } = await supabase
    .from("messages")
    .update({ content: trimmed, edited_at: new Date().toISOString() })
    .eq("id", messageId)
    .eq("sender_id", uid)
    .eq("deleted_for_everyone", false)
    .select("*")
    .single();

  if (error) return { status: false, message: error.message };
  return { status: true, message: data };
}

export async function deleteMessageForMeCall(messageId) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data: row } = await supabase
    .from("messages")
    .select("deleted_for")
    .eq("id", messageId)
    .maybeSingle();

  const nextArr = Array.from(new Set([...(row?.deleted_for || []), uid]));
  const { error } = await supabase
    .from("messages")
    .update({ deleted_for: nextArr })
    .eq("id", messageId);

  if (error) return { status: false, message: error.message };
  return { status: true };
}

export async function deleteMessageForEveryoneCall(messageId) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data, error } = await supabase
    .from("messages")
    .update({ deleted_for_everyone: true, content: "" })
    .eq("id", messageId)
    .eq("sender_id", uid)
    .select("*")
    .single();

  if (error) return { status: false, message: error.message };
  return { status: true, message: data };
}

export async function deleteConversationForMeCall(peerId) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data: msgs, error } = await supabase
    .from("messages")
    .select("id, deleted_for")
    .or(
      `and(sender_id.eq.${uid},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${uid})`
    );

  if (error) return { status: false, message: error.message };

  await Promise.all(
    (msgs || []).map((m) => {
      if (Array.isArray(m.deleted_for) && m.deleted_for.includes(uid)) {
        return Promise.resolve();
      }
      const nextArr = Array.from(new Set([...(m.deleted_for || []), uid]));
      return supabase.from("messages").update({ deleted_for: nextArr }).eq("id", m.id);
    })
  );

  return { status: true };
}

export async function updateLastSeen() {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const uid = await getFastUserId();
    if (!uid) return;
    await supabase
      .from("profiles")
      .update({ last_seen: new Date().toISOString() })
      .eq("id", uid);
  } catch {
    // Ignore if last_seen column is not yet added
  }
}

export async function markMessagesRead(peerId) {
  if (!isSupabaseConfigured || !supabase || !peerId) return;
  try {
    const uid = await getFastUserId();
    if (!uid) return;
    await supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("sender_id", peerId)
      .eq("receiver_id", uid)
      .is("read_at", null);
  } catch {
    // Ignore if read_at column is not yet added
  }
}

export async function getUnreadMessages() {
  if (!isSupabaseConfigured || !supabase) return [];
  try {
    const uid = await getFastUserId();
    if (!uid) return [];
    const { data, error } = await supabase
      .from("messages")
      .select("id, sender_id, content, created_at, read_at")
      .eq("receiver_id", uid)
      .is("read_at", null)
      .order("id", { ascending: false })
      .limit(20);
    if (error) return [];
    return data || [];
  } catch {
    return [];
  }
}
