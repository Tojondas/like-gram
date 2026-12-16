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

function compressImageToDataUrl(file, maxDim = 1080, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(objUrl);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch (err) {
        URL.revokeObjectURL(objUrl);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objUrl);
      reject(err);
    };
    img.src = objUrl;
  });
}

const ALLOWED_CHAT_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "mp4",
  "webm",
  "mov",
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "aac",
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "csv",
  "ppt",
  "pptx",
  "txt",
  "zip",
]);

export async function uploadChatMediaCall(file) {
  if (!file) return { status: false, message: "No media file selected" };
  const extFromName = file.name?.includes(".")
    ? file.name.split(".").pop()?.toLowerCase().trim()
    : "";
  const isImage = file.type.startsWith("image/");
  const isVideo = file.type.startsWith("video/");
  const isAudio =
    file.type.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac"].includes(extFromName);
  const isDoc =
    !isImage &&
    !isVideo &&
    !isAudio &&
    (ALLOWED_CHAT_EXTENSIONS.has(extFromName) ||
      file.type === "application/pdf" ||
      file.type.includes("word") ||
      file.type.includes("excel") ||
      file.type.includes("spreadsheet") ||
      file.type.includes("powerpoint") ||
      file.type.includes("presentation") ||
      file.type === "text/plain" ||
      file.type === "text/csv" ||
      file.type === "application/zip");

  if (!isImage && !isVideo && !isAudio && !isDoc) {
    return {
      status: false,
      message: "Unsupported file type. Supported: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, MP3, WAV, GIF, images & videos.",
    };
  }

  const maxBytes = isVideo || isDoc ? 25 * 1024 * 1024 : isAudio ? 15 * 1024 * 1024 : 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      status: false,
      message: isImage
        ? "Photo must be smaller than 8MB."
        : isAudio
        ? "Audio must be smaller than 15MB."
        : "File must be smaller than 25MB.",
    };
  }

  const readAsDataUrl = () =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  if (!isSupabaseConfigured || !supabase) {
    if (isImage) {
      const dataUrl = await compressImageToDataUrl(file);
      return { status: true, url: dataUrl, type: "image", fileName: file.name, fileSize: file.size };
    }
    if (isAudio || (extFromName === "pdf" && file.size <= 2 * 1024 * 1024)) {
      const dataUrl = await readAsDataUrl();
      return {
        status: true,
        url: dataUrl,
        type: isAudio ? "audio" : "file",
        fileName: file.name,
        fileSize: file.size,
      };
    }
    return { status: false, message: "Supabase Storage is required for large files and videos." };
  }

  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const baseMime = (
    file.type ||
    (isVideo
      ? "video/mp4"
      : isAudio
      ? "audio/mpeg"
      : extFromName === "pdf"
      ? "application/pdf"
      : isDoc
      ? "application/octet-stream"
      : "image/jpeg")
  )
    .split(";")[0]
    .trim();
  const ext =
    extFromName ||
    (isVideo ? "mp4" : isAudio ? baseMime.split("/")[1] || "webm" : isDoc ? "bin" : "jpg");
  const prefix = isAudio ? "voice" : isDoc ? "files" : "chat";
  const path = `${uid}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  try {
    const { error: uploadErr } = await supabase.storage
      .from("reels")
      .upload(path, file, {
        contentType: baseMime,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadErr) {
      if (file.type === "image/gif" && file.size <= 2 * 1024 * 1024) {
        try {
          const gifDataUrl = await readAsDataUrl();
          if (gifDataUrl) return { status: true, url: gifDataUrl, type: "gif", fileName: file.name, fileSize: file.size };
        } catch {
          // fall through
        }
      }
      if (isAudio && file.size <= 2 * 1024 * 1024) {
        try {
          const audioDataUrl = await readAsDataUrl();
          if (audioDataUrl) return { status: true, url: audioDataUrl, type: "audio", fileName: file.name, fileSize: file.size };
        } catch {
          // fall through
        }
      }
      if (isImage) {
        try {
          const compressed = await compressImageToDataUrl(file, 960, 0.78);
          return { status: true, url: compressed, type: "image", fileName: file.name, fileSize: file.size };
        } catch {
          // fall through to error
        }
      }
      return {
        status: false,
        message: `Upload failed: ${uploadErr.message}`,
      };
    }

    const { data: pub } = supabase.storage.from("reels").getPublicUrl(path);
    if (!pub?.publicUrl) {
      return { status: false, message: "Could not get file URL after upload." };
    }
    return {
      status: true,
      url: pub.publicUrl,
      type: isVideo
        ? "video"
        : isAudio
        ? "audio"
        : file.type === "image/gif" || extFromName === "gif"
        ? "gif"
        : isDoc
        ? "file"
        : "image",
      fileName: file.name,
      fileSize: file.size,
      mimeType: baseMime,
    };
  } catch (err) {
    return {
      status: false,
      message: err?.message || "Media upload failed",
    };
  }
}

export async function sendMessageTo(receiverId, content, media = null) {
  const allowedMediaTypes = new Set(["image", "video", "audio", "gif", "sticker", "file"]);
  const mediaType = allowedMediaTypes.has(media?.type) ? media.type : "image";
  const hasMediaData = media && (media.url || media.emoji || media.label);
  const mediaPayload = hasMediaData
    ? `__LG_MEDIA__::${JSON.stringify({
        type: mediaType,
        ...(media.url ? { url: media.url } : {}),
        ...(media.emoji ? { emoji: media.emoji } : {}),
        ...(media.label ? { label: media.label } : {}),
        ...(media.bg ? { bg: media.bg } : {}),
        ...(media.anim ? { anim: media.anim } : {}),
        ...(typeof media.duration === "number" ? { duration: media.duration } : {}),
        ...(media.fileName ? { fileName: media.fileName } : {}),
        ...(typeof media.fileSize === "number" ? { fileSize: media.fileSize } : {}),
        ...(media.mimeType ? { mimeType: media.mimeType } : {}),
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
    ? mediaType === "video"
      ? "sent you a video"
      : mediaType === "audio"
      ? "sent you a voice message"
      : mediaType === "file"
      ? `sent you a file: ${media?.fileName || "Attachment"}`
      : mediaType === "gif"
      ? "sent you a GIF"
      : mediaType === "sticker"
      ? "sent you a sticker"
      : "sent you a photo"
    : `sent you a message: "${finalContent.slice(0, 60)}"`;

  createNotificationCall({
    user_id: receiverId,
    type: "message",
    message: notifPreview,
    reference_id: data?.id,
  }).catch(() => {});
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

  const { data: existing } = await supabase
    .from("messages")
    .select("content")
    .eq("id", messageId)
    .eq("sender_id", uid)
    .maybeSingle();

  const { data, error } = await supabase
    .from("messages")
    .update({ deleted_for_everyone: true, content: "" })
    .eq("id", messageId)
    .eq("sender_id", uid)
    .select("*")
    .single();

  if (error) return { status: false, message: error.message };

  if (typeof existing?.content === "string" && existing.content.startsWith("__LG_MEDIA__::")) {
    try {
      const parsed = JSON.parse(existing.content.slice("__LG_MEDIA__::".length));
      const urlStr = String(parsed?.url || "");
      const marker = "/storage/v1/object/public/reels/";
      const idx = urlStr.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(urlStr.slice(idx + marker.length).split("?")[0]);
        if (storagePath.startsWith(`${uid}/`) || storagePath.startsWith(`chat/${uid}/`)) {
          supabase.storage.from("reels").remove([storagePath]).catch(() => {});
        }
      }
    } catch {
      // Ignore storage cleanup error
    }
  }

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

export async function getLatestConversationActivity() {
  if (!isSupabaseConfigured || !supabase) return {};
  try {
    const uid = await getFastUserId();
    if (!uid) return {};
    const { data, error } = await supabase
      .from("messages")
      .select("id, sender_id, receiver_id, content, created_at, read_at, deleted_for, deleted_for_everyone")
      .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
      .order("created_at", { ascending: false })
      .limit(300);

    if (error || !Array.isArray(data)) return {};
    const map = {};
    for (const m of data) {
      if (Array.isArray(m.deleted_for) && m.deleted_for.includes(uid)) continue;
      const peerId = String(m.sender_id) === String(uid) ? m.receiver_id : m.sender_id;
      if (!peerId) continue;
      const ts = new Date(m.created_at).getTime() || 0;
      if (!map[peerId]) {
        map[peerId] = {
          lastAt: ts,
          lastMessage: m,
          unreadCount: 0,
        };
      }
      if (String(m.receiver_id) === String(uid) && !m.read_at && !m.deleted_for_everyone) {
        map[peerId].unreadCount += 1;
      }
    }
    return map;
  } catch {
    return {};
  }
}
