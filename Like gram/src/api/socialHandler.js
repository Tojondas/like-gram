import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { localStore } from "../lib/localStore";

export async function getPeopleAndRequests() {
  if (!isSupabaseConfigured) {
    return localStore.getPeopleAndRequests();
  }

  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id;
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
  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id;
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
  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id;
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
  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id;
  if (!uid) return { status: false, message: "Unauthorized" };

  const { error } = await supabase.from("friend_requests").upsert({
    sender_id: uid,
    receiver_id: receiverId,
    status: "pending",
  });
  if (error) return { status: false, message: error.message };
  return { status: true };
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
    const { error } = await supabase
      .from("friend_requests")
      .update({ status: "accepted" })
      .eq("id", requestId);
    if (error) return { status: false, message: error.message };
  }
  return { status: true };
}

export async function getMessagesWith(peerId) {
  if (!isSupabaseConfigured) {
    return localStore.getMessages(peerId);
  }
  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id;
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${uid},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${uid})`
    )
    .order("id", { ascending: true });

  if (error) return { status: false, message: error.message };
  return { status: true, messages: data || [] };
}

export async function sendMessageTo(receiverId, content) {
  if (!isSupabaseConfigured) {
    return localStore.sendMessage(receiverId, content);
  }
  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id;
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data, error } = await supabase
    .from("messages")
    .insert({ sender_id: uid, receiver_id: receiverId, content: content.trim() })
    .select("*")
    .single();

  if (error) return { status: false, message: error.message };
  return { status: true, message: data };
}

export async function updateLastSeen() {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data: authData } = await supabase.auth.getUser();
    const uid = authData?.user?.id;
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
    const { data: authData } = await supabase.auth.getUser();
    const uid = authData?.user?.id;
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
    const { data: authData } = await supabase.auth.getUser();
    const uid = authData?.user?.id;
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
