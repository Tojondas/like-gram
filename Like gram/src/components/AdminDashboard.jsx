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

  if (!verifiedAdmin || !user || user.role !== "admin") return null;

  return (
    <div className="min-h-screen bg-[#f0f7ff] text-slate-900 flex flex-col md:flex-row">
      <ToastContainer position="top-right" stacked limit={3} />

      {/* Dedicated Admin Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-blue-100 p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2.5 pb-5 border-b border-blue-50">
            <img
              src="/logo.png"
              alt="Like Gram Logo"
              className="h-9 w-9 object-contain drop-shadow-sm"
            />
            <div>
              <h1 className="text-sm font-bold text-slate-900 leading-none">
                Like <span className="text-blue-600">Gram</span>
              </h1>
              <p className="text-[11px] font-medium text-slate-500 mt-1">Admin Panel</p>
            </div>
          </div>

          <nav className="mt-4 md:mt-5 flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`flex shrink-0 md:w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                activeTab === "overview"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-700 hover:bg-blue-50"
              }`}
            >
              <Squares2X2Icon className="h-4 w-4" />
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`flex shrink-0 md:w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                activeTab === "users"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-700 hover:bg-blue-50"
              }`}
            >
              <UsersIcon className="h-4 w-4" />
              Users ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("posts")}
              className={`flex shrink-0 md:w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                activeTab === "posts"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-700 hover:bg-blue-50"
              }`}
            >
              <DocumentTextIcon className="h-4 w-4" />
              Posts ({posts.length})
            </button>
          </nav>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
          <div className="px-2 py-1">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.first_name} {user.last_name}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition"
          >
            <ArrowRightOnRectangleIcon className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 space-y-6 overflow-x-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 capitalize">
              {activeTab === "overview"
                ? "Admin Overview"
                : activeTab === "users"
                ? "Manage Users"
                : "Manage Posts"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate administration dashboard for Like Gram
            </p>
          </div>

          <button
            type="button"
            onClick={loadAllAdminData}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <ArrowPathIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Total Users</span>
              <UsersIcon className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats?.totalUsers ?? 0}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {stats?.activeUsers ?? 0} active · {stats?.bannedUsers ?? 0} banned
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Total Posts</span>
              <DocumentTextIcon className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats?.totalPosts ?? 0}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Published items</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Comments</span>
              <ChatBubbleLeftRightIcon className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats?.totalComments ?? 0}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">User replies</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Total Likes</span>
              <HeartIcon className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats?.totalLikes ?? 0}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Post reactions</p>
          </div>
        </div>

        {/* Users / Posts Table */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("users")}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                  activeTab === "users" || activeTab === "overview"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                }`}
              >
                Users ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("posts")}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                  activeTab === "posts"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                }`}
              >
                Posts ({posts.length})
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {activeTab !== "posts" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Activity</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isSelf = u.user_id === user.user_id;
                    return (
                      <tr key={u.user_id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={u.profile_pic}
                              alt={u.first_name}
                              className="h-8 w-8 rounded-md object-cover"
                            />
                            <div>
                              <div className="font-semibold text-slate-900">
                                {u.first_name} {u.last_name}
                                {isSelf && (
                                  <span className="ml-1 text-[10px] text-slate-500">(You)</span>
                                )}
                              </div>
                              <div className="text-slate-500">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 uppercase">
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-medium uppercase ${
                              u.status === "active"
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {u.post_count} posts · {u.comment_count} comments
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleToggleRole(u)}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            >
                              {u.role === "admin" ? "Make User" : "Make Admin"}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleToggleStatus(u)}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            >
                              {u.status === "active" ? "Ban" : "Unban"}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleDeleteUser(u)}
                              className="rounded-md border border-red-200 bg-red-50 p-1 text-red-600 hover:bg-red-100 disabled:opacity-40"
                              title="Delete user"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Author</th>
                    <th className="px-4 py-3">Content</th>
                    <th className="px-4 py-3">Engagement</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPosts.map((p) => (
                    <tr key={p.post_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-900">
                        {p.first_name} {p.last_name}
                      </td>
                      <td className="px-4 py-3 max-w-md text-slate-600">
                        <p className="line-clamp-2">{p.description}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                        {p.likes} likes · {p.comments} comments
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeletePost(p.post_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-100"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
