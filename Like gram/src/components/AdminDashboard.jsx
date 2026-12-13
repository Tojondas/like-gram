import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import { signOutUser } from "../api/loginHandler";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import {
  getAdminStats,
  getAdminUsers,
  updateAdminUser,
  deleteAdminUser,
  getAdminPosts,
  deleteAdminPost,
} from "../api/adminHandler";
import {
  UsersIcon,
  DocumentTextIcon,
  ChatBubbleLeftRightIcon,
  HeartIcon,
  ShieldCheckIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ArrowRightOnRectangleIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user_token"));
    } catch {
      return null;
    }
  });

  const [verifiedAdmin, setVerifiedAdmin] = useState(false);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [activeTab, setActiveTab] = useState("overview"); // overview | users | posts
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const verifyAndLoad = async () => {
      if (isSupabaseConfigured && supabase) {
        const { data: authData } = await supabase.auth.getUser();
        if (!authData?.user) {
          if (active) navigate("/admin/login");
          return;
        }
        const { data: profile } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, email, role, status, profile_pic")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (!profile || profile.role !== "admin" || profile.status !== "active") {
          if (active) {
            toast.error("Access Denied: Administrator privileges required");
            navigate("/dashboard");
          }
          return;
        }

        if (!active) return;
        const verifiedUser = {
          user_id: profile.id,
          first_name: profile.first_name,
          last_name: profile.last_name,
          email: profile.email,
          role: profile.role,
          status: profile.status,
          profile_pic: profile.profile_pic,
        };
        setUser(verifiedUser);
        localStorage.setItem("user_token", JSON.stringify(verifiedUser));
        setVerifiedAdmin(true);
        loadAllAdminData();
        return;
      }

      const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";
      const token = localStorage.getItem("auth_token");
      if (!isLoggedIn || !token || !user) {
        navigate("/admin/login");
        return;
      }
      if (user.role !== "admin") {
        toast.error("Admin access required");
        navigate("/dashboard");
        return;
      }
      setVerifiedAdmin(true);
      loadAllAdminData();
    };

    verifyAndLoad();
    return () => {
      active = false;
    };
  }, []);

  const syncInFlightRef = useRef(false);

  const loadAllAdminData = async () => {
    setLoading(true);
    const [statsRes, usersRes, postsRes] = await Promise.all([
      getAdminStats(),
      getAdminUsers(),
      getAdminPosts(),
    ]);
    setLoading(false);

    if (statsRes?.status) setStats(statsRes.stats);
    if (usersRes?.status) setUsers(usersRes.users || []);
    if (postsRes?.status) setPosts(postsRes.posts || []);
  };

  const refreshAdminSilently = async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      const [statsRes, usersRes, postsRes] = await Promise.all([
        getAdminStats(),
        getAdminUsers(),
        getAdminPosts(),
      ]);
      if (statsRes?.status) setStats(statsRes.stats);
      if (usersRes?.status) setUsers(usersRes.users || []);
      if (postsRes?.status) setPosts(postsRes.posts || []);
    } finally {
      syncInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!user || user.role !== "admin") return;

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel("likegram-admin-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
          refreshAdminSilently();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => {
          refreshAdminSilently();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "likes" }, () => {
          refreshAdminSilently();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "comments" }, () => {
          refreshAdminSilently();
        })
        .subscribe();
    }

    const handleFocus = () => refreshAdminSilently();
    window.addEventListener("focus", handleFocus);

    return () => {
      if (channel && supabase) supabase.removeChannel(channel);
      window.removeEventListener("focus", handleFocus);
    };
  }, [user?.user_id, user?.role]);

  const handleSignOut = async () => {
    await signOutUser();
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user_token");
    navigate("/admin/login");
  };

  const handleToggleRole = async (targetUser) => {
    const nextRole = targetUser.role === "admin" ? "user" : "admin";
    const res = await updateAdminUser(targetUser.user_id, { role: nextRole });
    if (res?.status) {
      toast.success(`${targetUser.first_name} is now ${nextRole}`);
      loadAllAdminData();
    } else {
      toast.error(res?.message || "Failed to update role");
    }
  };

  const handleToggleStatus = async (targetUser) => {
    const nextStatus = targetUser.status === "active" ? "banned" : "active";
    const res = await updateAdminUser(targetUser.user_id, { status: nextStatus });
    if (res?.status) {
      toast.success(
        `${targetUser.first_name} is now ${nextStatus}`
      );
      loadAllAdminData();
    } else {
      toast.error(res?.message || "Failed to update status");
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Delete user ${targetUser.email} and all their posts?`)) return;
    const res = await deleteAdminUser(targetUser.user_id);
    if (res?.status) {
      toast.success("User deleted");
      loadAllAdminData();
    } else {
      toast.error(res?.message || "Failed to delete user");
    }
  };

  const handleDeletePost = async (postId) => {
    const res = await deleteAdminPost(postId);
    if (res?.status) {
      toast.success("Post deleted");
      loadAllAdminData();
    } else {
      toast.error(res?.message || "Failed to delete post");
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      `${u.first_name} ${u.last_name}`.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const filteredPosts = posts.filter((p) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      (p.description || "").toLowerCase().includes(q) ||
      `${p.first_name} ${p.last_name}`.toLowerCase().includes(q)
    );
  });

  if (!verifiedAdmin || !user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#E6F0FF] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#DCE6F7] bg-white px-8 py-6">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#0866FF] border-t-transparent" />
          <p className="text-xs font-semibold text-[#475569]">
            Verifying administrator access...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#E6F0FF] text-[#0F172A] flex flex-col md:flex-row">
      <ToastContainer position="top-right" stacked limit={3} />

      {/* Dedicated Admin Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-[#DCE6F7] p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center justify-between gap-2.5 pb-5 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Like Gram Logo"
                className="h-9 w-9 object-contain"
              />
              <div>
                <h1 className="text-sm font-extrabold text-[#0F172A] leading-none">
                  Like <span className="text-[#0866FF]">Gram</span>
                </h1>
                <p className="text-[11px] font-semibold text-[#64748B] mt-1">
                  Admin Console
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F3FF] px-2 py-0.5 text-[10px] font-bold text-[#0866FF]">
              <ShieldCheckIcon className="h-3 w-3" />
              Admin
            </span>
          </div>

          <nav className="mt-4 md:mt-5 flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`flex shrink-0 md:w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                activeTab === "overview"
                  ? "bg-[#0866FF] text-white"
                  : "text-[#334155] hover:bg-[#F0F7FF]"
              }`}
            >
              <Squares2X2Icon className="h-4 w-4" />
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`flex shrink-0 md:w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                activeTab === "users"
                  ? "bg-[#0866FF] text-white"
                  : "text-[#334155] hover:bg-[#F0F7FF]"
              }`}
            >
              <UsersIcon className="h-4 w-4" />
              Users ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("posts")}
              className={`flex shrink-0 md:w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                activeTab === "posts"
                  ? "bg-[#0866FF] text-white"
                  : "text-[#334155] hover:bg-[#F0F7FF]"
              }`}
            >
              <DocumentTextIcon className="h-4 w-4" />
              Posts ({posts.length})
            </button>
          </nav>
        </div>

        <div className="mt-6 pt-4 border-t border-[#E2E8F0] space-y-2">
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2">
            <p className="text-xs font-bold text-[#0F172A] truncate">
              {user.first_name} {user.last_name}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#DC2626] hover:bg-[#FEE2E2]/60 transition"
          >
            <ArrowRightOnRectangleIcon className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-7 space-y-5 overflow-x-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-[#0F172A]">
              {activeTab === "overview"
                ? "Admin Overview"
                : activeTab === "users"
                ? "Manage Users"
                : "Manage Posts"}
            </h2>
            <p className="text-xs font-medium text-[#64748B] mt-0.5">
              Real-time platform moderation &amp; analytics for Like Gram
            </p>
          </div>

          <button
            type="button"
            onClick={loadAllAdminData}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#DCE6F7] bg-white px-4 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition"
          >
            <ArrowPathIcon className={`h-4 w-4 text-[#0866FF] ${loading ? "animate-spin" : ""}`} />
            Refresh Data
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-[#DCE6F7] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#64748B]">Total Users</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E7F3FF] text-[#0866FF]">
                <UsersIcon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
              {stats?.totalUsers ?? 0}
            </div>
            <p className="mt-1 text-[11px] font-medium text-[#64748B]">
              {stats?.activeUsers ?? 0} active · {stats?.bannedUsers ?? 0} banned
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE6F7] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#64748B]">Total Posts</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
                <DocumentTextIcon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
              {stats?.totalPosts ?? 0}
            </div>
            <p className="mt-1 text-[11px] font-medium text-[#64748B]">Published items</p>
          </div>

          <div className="rounded-2xl border border-[#DCE6F7] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#64748B]">Comments</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#7C3AED]">
                <ChatBubbleLeftRightIcon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
              {stats?.totalComments ?? 0}
            </div>
            <p className="mt-1 text-[11px] font-medium text-[#64748B]">User replies</p>
          </div>

          <div className="rounded-2xl border border-[#DCE6F7] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#64748B]">Total Likes</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#E41E3F]">
                <HeartIcon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
              {stats?.totalLikes ?? 0}
            </div>
            <p className="mt-1 text-[11px] font-medium text-[#64748B]">Post reactions</p>
          </div>
        </div>

        {/* Users / Posts Table */}
        <div className="rounded-2xl border border-[#DCE6F7] bg-white overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] p-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("users")}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  activeTab === "users" || activeTab === "overview"
                    ? "bg-[#0866FF] text-white"
                    : "bg-[#F0F7FF] text-[#0866FF] hover:bg-[#DBEAFE]"
                }`}
              >
                Users ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("posts")}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  activeTab === "posts"
                    ? "bg-[#0866FF] text-white"
                    : "bg-[#F0F7FF] text-[#0866FF] hover:bg-[#DBEAFE]"
                }`}
              >
                Posts ({posts.length})
              </button>
            </div>

            <div className="relative w-full sm:w-72">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search users or posts..."
                className="w-full rounded-xl border border-[#DCE6F7] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {activeTab !== "posts" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">User</th>
                    <th className="px-4 py-3 font-bold">Role</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold">Activity</th>
                    <th className="px-4 py-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredUsers.map((u) => {
                    const isSelf = u.user_id === user.user_id;
                    return (
                      <tr key={u.user_id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={u.profile_pic}
                              alt={u.first_name}
                              className="h-9 w-9 rounded-full object-cover border border-[#DCE6F7] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-[#0F172A] truncate">
                                {u.first_name} {u.last_name}
                                {isSelf && (
                                  <span className="ml-1 text-[10px] font-semibold text-[#0866FF]">(You)</span>
                                )}
                              </div>
                              <div className="text-[#64748B] truncate">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-lg bg-[#F0F7FF] px-2.5 py-1 text-[11px] font-bold text-[#0866FF] uppercase">
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
                              u.status === "active"
                                ? "bg-[#ECFDF5] text-[#059669]"
                                : "bg-[#FEE2E2] text-[#DC2626]"
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[#475569] font-medium whitespace-nowrap">
                          {u.post_count} posts · {u.comment_count} comments
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleToggleRole(u)}
                              className="rounded-lg border border-[#DCE6F7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F0F7FF] disabled:opacity-40"
                            >
                              {u.role === "admin" ? "Make User" : "Make Admin"}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleToggleStatus(u)}
                              className="rounded-lg border border-[#DCE6F7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F0F7FF] disabled:opacity-40"
                            >
                              {u.status === "active" ? "Ban" : "Unban"}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleDeleteUser(u)}
                              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-1.5 text-[#DC2626] hover:bg-[#FEE2E2] disabled:opacity-40"
                              title="Delete user"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs font-medium text-[#64748B]">
                        No users match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] uppercase">
                  <tr>
                    <th className="px-4 py-3 font-bold">Author</th>
                    <th className="px-4 py-3 font-bold">Content</th>
                    <th className="px-4 py-3 font-bold">Engagement</th>
                    <th className="px-4 py-3 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredPosts.map((p) => (
                    <tr key={p.post_id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-[#0F172A]">
                        {p.first_name} {p.last_name}
                      </td>
                      <td className="px-4 py-3 max-w-md text-[#334155]">
                        <p className="line-clamp-2 break-words">{p.description || "(Photo post)"}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#64748B] font-medium">
                        {p.likes} likes · {p.comments} comments
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeletePost(p.post_id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-bold text-[#DC2626] hover:bg-[#FEE2E2]"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredPosts.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-xs font-medium text-[#64748B]">
                        No posts match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
