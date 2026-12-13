import { supabase, isSupabaseConfigured, getFastUserId } from "../lib/supabase";
import { createNotificationCall } from "./notificationHandler";

export async function uploadReelMediaCall(videoFile, thumbnailFile = null) {
  if (!isSupabaseConfigured || !supabase) {
    return { status: false, message: "Supabase Storage is required for video uploads." };
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  if (!videoFile || !videoFile.type.startsWith("video/")) {
    return { status: false, message: "Please select a valid video file (MP4, WebM, MOV)." };
  }
  if (videoFile.size > 50 * 1024 * 1024) {
    return { status: false, message: "Video must be smaller than 50MB." };
  }

  const ext = videoFile.name.split(".").pop() || "mp4";
  const videoPath = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from("reels")
    .upload(videoPath, videoFile, { contentType: videoFile.type, upsert: false });

  if (uploadErr) {
    return {
      status: false,
      message: `Upload failed: ${uploadErr.message}. Make sure the 'reels' storage bucket exists.`,
    };
  }

  const { data: videoPublic } = supabase.storage.from("reels").getPublicUrl(videoPath);
  let thumbnailUrl = null;

  if (thumbnailFile) {
    const thumbExt = thumbnailFile.name?.split(".").pop() || "jpg";
    const thumbPath = `${uid}/thumb-${Date.now()}.${thumbExt}`;
    const { error: thumbErr } = await supabase.storage
      .from("reels")
      .upload(thumbPath, thumbnailFile, {
        contentType: thumbnailFile.type || "image/jpeg",
        upsert: false,
      });
    if (!thumbErr) {
      const { data: thumbPublic } = supabase.storage.from("reels").getPublicUrl(thumbPath);
      thumbnailUrl = thumbPublic?.publicUrl || null;
    }
  }

  return {
    status: true,
    video_url: videoPublic?.publicUrl,
    thumbnail_url: thumbnailUrl,
  };
}

export async function getReelsFeedCall(limit = 15, offset = 0) {
  if (!isSupabaseConfigured || !supabase) {
    return { status: true, reels: [] };
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, reels: [] };

  const [{ data, error }, { data: followRows }] = await Promise.all([
    supabase
      .from("reels")
      .select(
        `
        *,
        profiles!reels_user_id_fkey (id, first_name, last_name, profile_pic),
        reel_likes (user_id),
        reel_saves (user_id),
        reel_views (viewer_id),
        reel_comments (
          id, parent_id, content, created_at, user_id,
          profiles!reel_comments_user_id_fkey (first_name, last_name, profile_pic)
        )
      `
      )
      .order("id", { ascending: false })
      .range(offset, offset + limit - 1),
    supabase.from("follows").select("following_id").eq("follower_id", uid),
  ]);

  if (error) return { status: false, message: error.message, reels: [] };

  const followingSet = new Set((followRows || []).map((f) => f.following_id));

  const reels = (data || []).map((r) => {
    const likesArr = r.reel_likes || [];
    const savesArr = r.reel_saves || [];
    const viewsArr = r.reel_views || [];
    const commentsArr = (r.reel_comments || []).sort((a, b) => a.id - b.id);
    return {
      id: r.id,
      user_id: r.user_id,
      first_name: r.profiles?.first_name || "Creator",
      last_name: r.profiles?.last_name || "",
      profile_pic:
        r.profiles?.profile_pic ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          `${r.profiles?.first_name || "C"} ${r.profiles?.last_name || ""}`
        )}&background=0866ff&color=fff&bold=true&size=128`,
      video_url: r.video_url,
      thumbnail_url: r.thumbnail_url,
      caption: r.caption || "",
      hashtags: r.hashtags || "",
      created_at: r.created_at,
      likes: likesArr.length,
      liked_by_me: likesArr.some((l) => l.user_id === uid),
      saved_by_me: savesArr.some((s) => s.user_id === uid),
      views: viewsArr.length,
      is_following: followingSet.has(r.user_id),
      comments_list: commentsArr.map((c) => ({
        id: c.id,
        parent_id: c.parent_id || null,
        content: c.content,
        created_at: c.created_at,
        user_id: c.user_id,
        first_name: c.profiles?.first_name || "User",
        last_name: c.profiles?.last_name || "",
        profile_pic:
          c.profiles?.profile_pic ||
          `https://ui-avatars.com/api/?name=U&background=0866ff&color=fff&bold=true&size=128`,
      })),
    };
  });

  return { status: true, reels };
}

export async function createReelCall({ video_url, thumbnail_url, caption, hashtags }) {
  if (!isSupabaseConfigured || !supabase) {
    return { status: false, message: "Database not configured" };
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data, error } = await supabase
    .from("reels")
    .insert({
      user_id: uid,
      video_url,
      thumbnail_url: thumbnail_url || null,
      caption: (caption || "").trim(),
      hashtags: (hashtags || "").trim(),
    })
    .select(
      `
      *,
      profiles!reels_user_id_fkey (id, first_name, last_name, profile_pic)
    `
    )
    .single();

  if (error) return { status: false, message: error.message };

  return {
    status: true,
    reel: {
      id: data.id,
      user_id: data.user_id,
      first_name: data.profiles?.first_name || "Creator",
      last_name: data.profiles?.last_name || "",
      profile_pic: data.profiles?.profile_pic || "",
      video_url: data.video_url,
      thumbnail_url: data.thumbnail_url,
      caption: data.caption || "",
      hashtags: data.hashtags || "",
      created_at: data.created_at,
      likes: 0,
      liked_by_me: false,
      saved_by_me: false,
      views: 0,
      is_following: false,
      comments_list: [],
    },
  };
}

export async function updateReelCaptionCall(reelId, caption, hashtags) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { error } = await supabase
    .from("reels")
    .update({ caption: (caption || "").trim(), hashtags: (hashtags || "").trim() })
    .eq("id", reelId)
    .eq("user_id", uid);

  if (error) return { status: false, message: error.message };
  return { status: true };
}

export async function deleteReelCall(reelId) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const { error } = await supabase.from("reels").delete().eq("id", reelId);
  if (error) return { status: false, message: error.message };
  return { status: true };
}

export async function toggleReelLikeCall(reelId, ownerId) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data: existing } = await supabase
    .from("reel_likes")
    .select("user_id")
    .eq("user_id", uid)
    .eq("reel_id", reelId)
    .maybeSingle();

  if (existing) {
    await supabase.from("reel_likes").delete().eq("user_id", uid).eq("reel_id", reelId);
  } else {
    await supabase.from("reel_likes").insert({ user_id: uid, reel_id: reelId });
    if (ownerId && ownerId !== uid) {
      createNotificationCall({
        user_id: ownerId,
        type: "like",
        message: "liked your Reel.",
        reference_id: reelId,
      });
    }
  }

  const { count } = await supabase
    .from("reel_likes")
    .select("*", { count: "exact", head: true })
    .eq("reel_id", reelId);

  return { status: true, liked: !existing, likes: count || 0 };
}

export async function toggleReelSaveCall(reelId) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid) return { status: false };

  const { data: existing } = await supabase
    .from("reel_saves")
    .select("user_id")
    .eq("user_id", uid)
    .eq("reel_id", reelId)
    .maybeSingle();

  if (existing) {
    await supabase.from("reel_saves").delete().eq("user_id", uid).eq("reel_id", reelId);
  } else {
    await supabase.from("reel_saves").insert({ user_id: uid, reel_id: reelId });
  }
  return { status: true, saved: !existing };
}

export async function addReelCommentCall(reelId, ownerId, content, parentId = null) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid) return { status: false };

  const { data: c, error } = await supabase
    .from("reel_comments")
    .insert({ reel_id: reelId, user_id: uid, parent_id: parentId, content: content.trim() })
    .select(
      `
      id, parent_id, content, created_at, user_id,
      profiles!reel_comments_user_id_fkey (first_name, last_name, profile_pic)
    `
    )
    .single();

  if (error) return { status: false, message: error.message };

  if (ownerId && ownerId !== uid) {
    createNotificationCall({
      user_id: ownerId,
      type: "comment",
      message: `commented on your Reel: "${content.trim().slice(0, 50)}"`,
      reference_id: reelId,
    });
  }

  return {
    status: true,
    comment: {
      id: c.id,
      parent_id: c.parent_id || null,
      content: c.content,
      created_at: c.created_at,
      user_id: c.user_id,
      first_name: c.profiles?.first_name || "User",
      last_name: c.profiles?.last_name || "",
      profile_pic: c.profiles?.profile_pic || "",
    },
  };
}

export async function recordReelViewCall(reelId) {
  if (!isSupabaseConfigured || !supabase || !reelId) return;
  try {
    const uid = await getFastUserId();
    if (!uid) return;
    await supabase
      .from("reel_views")
      .upsert(
        { reel_id: reelId, viewer_id: uid, viewed_at: new Date().toISOString() },
        { onConflict: "reel_id,viewer_id" }
      );
  } catch {
    // Ignore errors
  }
}

export async function toggleFollowCreatorCall(creatorId) {
  if (!isSupabaseConfigured || !supabase) return { status: false };
  const uid = await getFastUserId();
  if (!uid || uid === creatorId) return { status: false };

  const { data: existing } = await supabase
    .from("follows")
    .select("follower_id")
    .eq("follower_id", uid)
    .eq("following_id", creatorId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("follows")
      .delete()
      .eq("follower_id", uid)
      .eq("following_id", creatorId);
  } else {
    await supabase.from("follows").insert({ follower_id: uid, following_id: creatorId });
  }
  return { status: true, following: !existing };
}
