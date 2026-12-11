import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { localStore } from "../lib/localStore";

export async function getAdminStats() {
  if (!isSupabaseConfigured) {
    return localStore.getAdminStats();
  }

  const [
    { count: totalUsers },
    { count: activeUsers },
    { count: bannedUsers },
    { count: adminUsers },
    { count: totalPosts },
    { count: totalComments },
    { count: totalLikes },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("status", "banned"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "admin"),
    supabase.from("posts").select("*", { count: "exact", head: true }),
    supabase.from("comments").select("*", { count: "exact", head: true }),
    supabase.from("likes").select("*", { count: "exact", head: true }),
  ]);

  return {
    status: true,
    stats: {
      totalUsers: totalUsers || 0,
      activeUsers: activeUsers || 0,
      bannedUsers: bannedUsers || 0,
      adminUsers: adminUsers || 0,
      totalPosts: totalPosts || 0,
      totalComments: totalComments || 0,
      totalLikes: totalLikes || 0,
    },
  };
}

export async function getAdminUsers() {
  if (!isSupabaseConfigured) {
    return localStore.getAdminUsers();
  }

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return { status: false, message: error.message };

  const { data: posts } = await supabase.from("posts").select("user_id");
  const { data: comments } = await supabase.from("comments").select("user_id");

  const postMap = {};
  const commentMap = {};
  (posts || []).forEach((p) => {
    postMap[p.user_id] = (postMap[p.user_id] || 0) + 1;
  });
  (comments || []).forEach((c) => {
    commentMap[c.user_id] = (commentMap[c.user_id] || 0) + 1;
  });

  return {
    status: true,
    users: (profiles || []).map((u) => ({
      user_id: u.id,
      first_name: u.first_name,
      last_name: u.last_name,
      email: u.email,
      gender: u.gender,
      role: u.role,
      status: u.status,
      bio: u.bio,
      profile_pic:
        u.profile_pic ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          `${u.first_name} ${u.last_name}`
        )}&background=f59e0b&color=0b0f17&bold=true&size=128`,
      post_count: postMap[u.id] || 0,
      comment_count: commentMap[u.id] || 0,
    })),
  };
}

export async function updateAdminUser(userId, payload) {
  if (!isSupabaseConfigured) {
    return localStore.updateAdminUser(userId, payload);
  }
  const { data, error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select("*")
    .single();

  if (error) return { status: false, message: error.message };
  return { status: true, user: data };
}

export async function deleteAdminUser(userId) {
  if (!isSupabaseConfigured) {
    return localStore.deleteAdminUser(userId);
  }
  const { error } = await supabase.from("profiles").delete().eq("id", userId);
  if (error) return { status: false, message: error.message };
  return { status: true, deleted_id: userId };
}

export async function getAdminPosts() {
  if (!isSupabaseConfigured) {
    return localStore.getAdminPosts();
  }

  const { data, error } = await supabase
    .from("posts")
    .select(
      `
      *,
      profiles!posts_user_id_fkey (first_name, last_name, profile_pic, role),
      likes (user_id),
      comments (id)
    `
    )
    .order("id", { ascending: false });

  if (error) return { status: false, message: error.message };

  return {
    status: true,
    posts: (data || []).map((p) => ({
      post_id: p.id,
      user_id: p.user_id,
      first_name: p.profiles?.first_name || "User",
      last_name: p.profiles?.last_name || "",
      profile_pic:
        p.profiles?.profile_pic ||
        `https://ui-avatars.com/api/?name=User&background=f59e0b&color=0b0f17&bold=true&size=128`,
      description: p.description,
      likes: (p.likes || []).length,
      comments: (p.comments || []).length,
      created_at: p.created_at,
    })),
  };
}

export async function deleteAdminPost(postId) {
  if (!isSupabaseConfigured) {
    return localStore.deletePost(postId);
  }
  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) return { status: false, message: error.message };
  return { status: true, deleted_id: postId };
}
