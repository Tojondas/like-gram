import { supabase, isSupabaseConfigured, getFastUserId } from "../lib/supabase";
import { localStore } from "../lib/localStore";
import { createNotificationCall } from "./notificationHandler";

function formatSupabasePost(row, currentUserId) {
  const author = row.profiles || {};
  const likesArr = row.likes || [];
  const bookmarksArr = row.bookmarks || [];
  const commentsArr = (row.comments || []).sort((a, b) => a.id - b.id);

  return {
    post_id: row.id,
    user_id: row.user_id,
    first_name: author.first_name || "User",
    last_name: author.last_name || "",
    author_role: author.role || "user",
    profile_pic:
      author.profile_pic ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${author.first_name || "U"} ${author.last_name || ""}`
      )}&background=f59e0b&color=0b0f17&bold=true&size=128`,
    description: row.description,
    pictureUrl: row.image_url,
    created_at: row.created_at,
    likes: likesArr.length,
    comments: commentsArr.length,
    comments_list: commentsArr.map((c) => ({
      comment_id: c.id,
      parent_id: c.parent_id || null,
      content: c.content,
      created_at: c.created_at,
      user_id: c.user_id,
      first_name: c.profiles?.first_name || "User",
      last_name: c.profiles?.last_name || "",
      role: c.profiles?.role || "user",
      profile_pic:
        c.profiles?.profile_pic ||
        `https://ui-avatars.com/api/?name=User&background=f59e0b&color=0b0f17&bold=true&size=128`,
    })),
    share: 0,
    saved: bookmarksArr.length,
    liked_by_me: currentUserId
      ? likesArr.some((l) => l.user_id === currentUserId)
      : false,
    saved_by_me: currentUserId
      ? bookmarksArr.some((b) => b.user_id === currentUserId)
      : false,
  };
}

export async function postFetchCall(method, body = null) {
  if (!isSupabaseConfigured) {
    if (method.toUpperCase() === "GET") return localStore.getPosts();
    if (method.toUpperCase() === "POST") return localStore.createPost(body || {});
    return { status: false, message: "Unsupported method" };
  }

  const currentUserId = await getFastUserId();

  if (method.toUpperCase() === "GET") {
    const { data, error } = await supabase
      .from("posts")
      .select(
        `
        *,
        profiles!posts_user_id_fkey (id, first_name, last_name, profile_pic, role, status),
        likes (user_id),
        bookmarks (user_id),
        comments (
          id, parent_id, content, created_at, user_id,
          profiles!comments_user_id_fkey (first_name, last_name, profile_pic, role)
        )
      `
      )
      .order("id", { ascending: false })
      .limit(40);

    if (error) return { status: false, message: error.message };

    const activePosts = (data || []).filter(
      (r) => !r.profiles || r.profiles.status !== "banned"
    );
    return {
      status: true,
      posts: activePosts.map((r) => formatSupabasePost(r, currentUserId)),
    };
  }

  if (method.toUpperCase() === "POST") {
    if (!currentUserId) return { status: false, message: "Please log in first." };

    const { data: inserted, error } = await supabase
      .from("posts")
      .insert({
        user_id: currentUserId,
        description: body?.description || "",
        image_url: body?.image_url || null,
      })
      .select(
        `
        *,
        profiles!posts_user_id_fkey (id, first_name, last_name, profile_pic, role, status),
        likes (user_id),
        bookmarks (user_id),
        comments (
          id, parent_id, content, created_at, user_id,
          profiles!comments_user_id_fkey (first_name, last_name, profile_pic, role)
        )
      `
      )
      .single();

    if (error) return { status: false, message: error.message };
    return {
      status: true,
      post: formatSupabasePost(inserted, currentUserId),
    };
  }

  return { status: false, message: "Unsupported method" };
}

export async function deletePostCall(postId) {
  if (!isSupabaseConfigured) {
    return localStore.deletePost(postId);
  }
  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) return { status: false, message: error.message };
  return { status: true, deleted_id: postId };
}

export async function toggleLikeCall(postId) {
  if (!isSupabaseConfigured) {
    return localStore.toggleLike(postId);
  }
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) return { status: false, message: "Unauthorized" };

  const { data: existing } = await supabase
    .from("likes")
    .select("user_id")
    .eq("user_id", userId)
    .eq("post_id", postId)
    .maybeSingle();

  if (existing) {
    await supabase.from("likes").delete().eq("user_id", userId).eq("post_id", postId);
  } else {
    await supabase.from("likes").insert({ user_id: userId, post_id: postId });
    const { data: postRow } = await supabase
      .from("posts")
      .select("user_id")
      .eq("id", postId)
      .maybeSingle();
    if (postRow?.user_id && postRow.user_id !== userId) {
      createNotificationCall({
        user_id: postRow.user_id,
        type: "like",
        message: "liked your post.",
        reference_id: postId,
      });
    }
  }

  const { count } = await supabase
    .from("likes")
    .select("*", { count: "exact", head: true })
    .eq("post_id", postId);

  return { status: true, liked: !existing, likes: count || 0 };
}

export async function toggleBookmarkCall(postId) {
  if (!isSupabaseConfigured) {
    return localStore.toggleBookmark(postId);
  }
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) return { status: false, message: "Unauthorized" };

  const { data: existing } = await supabase
    .from("bookmarks")
    .select("user_id")
    .eq("user_id", userId)
    .eq("post_id", postId)
    .maybeSingle();

  if (existing) {
    await supabase.from("bookmarks").delete().eq("user_id", userId).eq("post_id", postId);
  } else {
    await supabase.from("bookmarks").insert({ user_id: userId, post_id: postId });
  }

  const { count } = await supabase
    .from("bookmarks")
    .select("*", { count: "exact", head: true })
    .eq("post_id", postId);

  return { status: true, saved: !existing, saved_count: count || 0 };
}

export async function addCommentCall(postId, content, parentId = null) {
  if (!isSupabaseConfigured) {
    return localStore.addComment(postId, content, parentId);
  }
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) return { status: false, message: "Unauthorized" };

  const { data: c, error } = await supabase
    .from("comments")
    .insert({ post_id: postId, user_id: userId, parent_id: parentId, content })
    .select(
      `
      id, parent_id, content, created_at, user_id,
      profiles!comments_user_id_fkey (first_name, last_name, profile_pic, role)
    `
    )
    .single();

  if (error) return { status: false, message: error.message };

  const { data: postRow } = await supabase
    .from("posts")
    .select("user_id")
    .eq("id", postId)
    .maybeSingle();
  if (postRow?.user_id && postRow.user_id !== userId) {
    createNotificationCall({
      user_id: postRow.user_id,
      type: "comment",
      message: `commented: "${content.trim().slice(0, 60)}"`,
      reference_id: postId,
    });
  }

  return {
    status: true,
    comment: {
      comment_id: c.id,
      parent_id: c.parent_id || null,
      content: c.content,
      created_at: c.created_at,
      user_id: c.user_id,
      first_name: c.profiles?.first_name || "User",
      last_name: c.profiles?.last_name || "",
      role: c.profiles?.role || "user",
      profile_pic:
        c.profiles?.profile_pic ||
        `https://ui-avatars.com/api/?name=User&background=f59e0b&color=0b0f17&bold=true&size=128`,
    },
  };
}
