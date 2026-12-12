import { supabase, isSupabaseConfigured, getFastUserId } from "../lib/supabase";

const LOCAL_STORIES_KEY = "likegram_local_stories";

function getLocalStories() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_STORIES_KEY) || "[]");
    const now = Date.now();
    return raw.filter((s) => new Date(s.expires_at).getTime() > now);
  } catch {
    return [];
  }
}

function saveLocalStories(list) {
  try {
    localStorage.setItem(LOCAL_STORIES_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export async function getStoriesFeed(friendIds = []) {
  const friendSet = new Set((friendIds || []).map(String));

  if (!isSupabaseConfigured || !supabase) {
    const uid = (() => {
      try {
        return JSON.parse(localStorage.getItem("user_token"))?.user_id;
      } catch {
        return null;
      }
    })();
    const all = getLocalStories();
    const visible = all.filter((s) => {
      if (String(s.user_id) === String(uid)) return true;
      if (s.privacy === "public") return true;
      if (s.privacy === "friends") return friendSet.has(String(s.user_id));
      if (s.privacy === "custom") return (s.allowed_viewers || []).map(String).includes(String(uid));
      return false;
    });
    return { status: true, stories: visible };
  }

  const uid = await getFastUserId();
  if (!uid) return { status: false, stories: [] };

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("stories")
    .select(
      `
      *,
      profiles!stories_user_id_fkey (id, first_name, last_name, profile_pic),
      story_views (
        viewer_id,
        viewed_at,
        profiles!story_views_viewer_id_fkey (id, first_name, last_name, profile_pic)
      ),
      story_reactions (
        id,
        user_id,
        reaction,
        reply_text,
        created_at,
        profiles!story_reactions_user_id_fkey (id, first_name, last_name, profile_pic)
      )
    `
    )
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false });

  if (error) return { status: false, message: error.message, stories: [] };

  const visible = (data || [])
    .filter((s) => {
      if (s.user_id === uid) return true;
      if (s.privacy === "public") return true;
      if (s.privacy === "friends") return friendSet.has(String(s.user_id));
      if (s.privacy === "custom") return (s.allowed_viewers || []).includes(uid);
      return false;
    })
    .map((s) => ({
      id: s.id,
      user_id: s.user_id,
      first_name: s.profiles?.first_name || "User",
      last_name: s.profiles?.last_name || "",
      profile_pic:
        s.profiles?.profile_pic ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          `${s.profiles?.first_name || "U"} ${s.profiles?.last_name || ""}`
        )}&background=dbeafe&color=1d4ed8&bold=true&size=128`,
      media_url: s.media_url,
      media_type: s.media_type,
      caption: s.caption || "",
      bg_color: s.bg_color || "#0866FF",
      privacy: s.privacy,
      allowed_viewers: s.allowed_viewers || [],
      created_at: s.created_at,
      expires_at: s.expires_at,
      views: (s.story_views || []).map((v) => ({
        viewer_id: v.viewer_id,
        viewed_at: v.viewed_at,
        first_name: v.profiles?.first_name || "User",
        last_name: v.profiles?.last_name || "",
        profile_pic:
          v.profiles?.profile_pic ||
          `https://ui-avatars.com/api/?name=User&background=dbeafe&color=1d4ed8&bold=true&size=128`,
      })),
      reactions: (s.story_reactions || []).map((r) => ({
        id: r.id,
        user_id: r.user_id,
        reaction: r.reaction || "",
        reply_text: r.reply_text || "",
        created_at: r.created_at,
        first_name: r.profiles?.first_name || "User",
        last_name: r.profiles?.last_name || "",
        profile_pic:
          r.profiles?.profile_pic ||
          `https://ui-avatars.com/api/?name=User&background=dbeafe&color=1d4ed8&bold=true&size=128`,
      })),
    }));

  return { status: true, stories: visible };
}

export async function createStoryCall(payload) {
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const currentUser = (() => {
      try {
        return JSON.parse(localStorage.getItem("user_token"));
      } catch {
        return null;
      }
    })();
    if (!currentUser) return { status: false, message: "Unauthorized" };
    const newStory = {
      id: Date.now(),
      user_id: currentUser.user_id,
      first_name: currentUser.first_name,
      last_name: currentUser.last_name,
      profile_pic: currentUser.profile_pic,
      media_url: payload.media_url || null,
      media_type: payload.media_type || "text",
      caption: payload.caption || "",
      bg_color: payload.bg_color || "#0866FF",
      privacy: payload.privacy || "public",
      allowed_viewers: payload.allowed_viewers || [],
      created_at: new Date().toISOString(),
      expires_at: expiresAt,
      views: [],
    };
    const existing = getLocalStories();
    saveLocalStories([newStory, ...existing]);
    return { status: true, story: newStory };
  }

  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };

  const { data, error } = await supabase
    .from("stories")
    .insert({
      user_id: uid,
      media_url: payload.media_url || null,
      media_type: payload.media_type || "text",
      caption: (payload.caption || "").trim(),
      bg_color: payload.bg_color || "#0866FF",
      privacy: payload.privacy || "public",
      allowed_viewers: payload.allowed_viewers || [],
      expires_at: expiresAt,
    })
    .select(
      `
      *,
      profiles!stories_user_id_fkey (id, first_name, last_name, profile_pic)
    `
    )
    .single();

  if (error) return { status: false, message: error.message };

  return {
    status: true,
    story: {
      id: data.id,
      user_id: data.user_id,
      first_name: data.profiles?.first_name || "User",
      last_name: data.profiles?.last_name || "",
      profile_pic: data.profiles?.profile_pic || "",
      media_url: data.media_url,
      media_type: data.media_type,
      caption: data.caption || "",
      bg_color: data.bg_color || "#0866FF",
      privacy: data.privacy,
      allowed_viewers: data.allowed_viewers || [],
      created_at: data.created_at,
      expires_at: data.expires_at,
      views: [],
    },
  };
}

export async function recordStoryViewCall(storyId) {
  if (!storyId) return;
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const uid = await getFastUserId();
    if (!uid) return;
    await supabase
      .from("story_views")
      .upsert(
        { story_id: storyId, viewer_id: uid, viewed_at: new Date().toISOString() },
        { onConflict: "story_id,viewer_id" }
      );
  } catch {
    // Ignore view insert errors
  }
}

export async function deleteStoryCall(storyId) {
  if (!isSupabaseConfigured || !supabase) {
    const next = getLocalStories().filter((s) => s.id !== storyId);
    saveLocalStories(next);
    return { status: true };
  }
  const { error } = await supabase.from("stories").delete().eq("id", storyId);
  if (error) return { status: false, message: error.message };
  return { status: true };
}

export async function reactToStoryCall(storyId, { reaction = "", reply_text = "" }) {
  if (!storyId) return { status: false, message: "Missing story id" };
  if (!isSupabaseConfigured || !supabase) {
    return { status: true };
  }
  const uid = await getFastUserId();
  if (!uid) return { status: false, message: "Unauthorized" };
  const { data, error } = await supabase
    .from("story_reactions")
    .insert({
      story_id: storyId,
      user_id: uid,
      reaction,
      reply_text: reply_text.trim(),
    })
    .select("*")
    .single();
  if (error) return { status: false, message: error.message };
  return { status: true, item: data };
}
