import { useMemo, useState } from "react";
import {
  UserPlusIcon,
  UserMinusIcon,
  CheckIcon,
  XMarkIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  ClockIcon,
  NoSymbolIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { SearchTrie } from "../../lib/dsaEngine";
import {
  sendFriendRequest,
  respondFriendRequest,
  blockUserCall,
  unblockUserCall,
} from "../../api/socialHandler";
import { toast } from "react-toastify";

export default function FriendsPanel({
  people,
  blockedUsers = [],
  onRefresh,
  onMessageUser,
  onViewProfile,
}) {
  const [accountQuery, setAccountQuery] = useState("");

  const peopleTrie = useMemo(() => {
    const t = new SearchTrie();
    for (const p of people) {
      t.insert(`${p.first_name} ${p.last_name} ${p.email || ""} ${p.phone || ""}`, p.user_id);
    }
    return t;
  }, [people]);

  const filteredPeople = useMemo(() => {
    if (!accountQuery.trim()) return people;
    const ids = peopleTrie.searchPrefix(accountQuery);
    return people.filter((p) => ids.has(p.user_id));
  }, [people, peopleTrie, accountQuery]);

  const incoming = filteredPeople.filter((p) => p.relation === "received");
  const friends = filteredPeople.filter((p) => p.relation === "friends");
  const others = filteredPeople.filter(
    (p) => p.relation === "none" || p.relation === "sent"
  );

  const handleSend = async (person) => {
    const res = await sendFriendRequest(person.user_id);
    if (res?.status) {
      toast.success(
        res.autoAccepted
          ? `You and ${person.first_name} are now friends!`
          : `Friend request sent to ${person.first_name}!`
      );
      onRefresh();
    } else {
      toast.error(res?.message || "Could not send request");
    }
  };

  const handleRespond = async (requestId, action, name) => {
    const res = await respondFriendRequest(requestId, action);
    if (res?.status) {
      if (action === "accept") toast.success(`You and ${name} are now friends!`);
      else if (action === "unfriend") toast.info(`Removed ${name} from your friends.`);
      else if (action === "reject") toast.info("Request declined");
      else toast.info("Request cancelled");
      onRefresh();
    } else {
      toast.error(res?.message || "Action failed");
    }
  };

  const handleUnfriend = async (person) => {
    if (!window.confirm(`Unfriend ${person.first_name} ${person.last_name}?`)) {
      return;
    }
    await handleRespond(person.request_id, "unfriend", person.first_name);
  };

  const handleBlock = async (person) => {
    if (!window.confirm(`Block ${person.first_name} ${person.last_name}? You won't see their posts or messages.`)) {
      return;
    }
    const res = await blockUserCall(person.user_id);
    if (res?.status) {
      toast.info(`${person.first_name} has been blocked.`);
      onRefresh();
    } else {
      toast.error(res?.message || "Could not block user");
    }
  };

  const handleUnblock = async (person) => {
    const res = await unblockUserCall(person.user_id);
    if (res?.status) {
      toast.success(`${person.first_name} has been unblocked.`);
      onRefresh();
    } else {
      toast.error(res?.message || "Could not unblock user");
    }
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* Search Any Account */}
      <div className="rounded-2xl glass-card p-3.5 sm:p-4">
        <div className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B] dark:text-slate-400" />
          <input
            type="text"
            value={accountQuery}
            onChange={(e) => setAccountQuery(e.target.value)}
            placeholder="Search any user account by name, email, or phone..."
            className="w-full rounded-full glass-input py-2.5 pl-10 pr-4 text-xs sm:text-sm transition-all"
          />
        </div>
      </div>

      {/* Incoming Requests */}
      <div className="rounded-2xl glass-card p-4 sm:p-5">
        <h3 className="text-sm font-extrabold text-[#1C1E21] dark:text-white">
          Friend Requests ({incoming.length})
        </h3>
        {incoming.length === 0 ? (
          <p className="mt-2 text-xs text-[#65676B] dark:text-slate-400">
            No pending friend requests right now.
          </p>
        ) : (
          <div className="mt-3 max-h-[300px] overflow-y-auto overscroll-contain scroll-smooth pr-1 space-y-2.5">
            {incoming.map((p) => (
              <div
                key={p.user_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E4E6EB] dark:border-white/10 bg-white/60 dark:bg-white/5 p-3 hover:border-[#0866FF]/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onViewProfile && onViewProfile(p)}
                  className="flex items-center gap-3 min-w-0 text-left"
                >
                  <img
                    src={p.profile_pic}
                    alt={p.first_name}
                    className="h-10 w-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1C1E21] dark:text-white truncate hover:text-[#0866FF]">
                      {p.first_name} {p.last_name}
                    </p>
                    <p className="text-xs text-[#65676B] dark:text-slate-400 truncate">
                      {p.bio || "Like Gram user"}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRespond(p.request_id, "accept", p.first_name)}
                    className="inline-flex items-center gap-1 rounded-xl neon-gradient-btn px-3.5 py-2 text-xs"
                  >
                    <CheckIcon className="h-3.5 w-3.5" />
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(p.request_id, "reject", p.first_name)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#E4E6EB] dark:bg-white/10 px-3 py-2 text-xs font-semibold text-[#1C1E21] dark:text-slate-200 hover:bg-[#D8DADF] dark:hover:bg-white/20 transition-colors"
                  >
                    <XMarkIcon className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* My Friends */}
      <div className="rounded-2xl glass-card p-4 sm:p-5">
        <h3 className="text-sm font-extrabold text-[#1C1E21] dark:text-white">
          My Friends ({friends.length})
        </h3>
        {friends.length === 0 ? (
          <p className="mt-2 text-xs text-[#65676B] dark:text-slate-400">
            Accept or send a friend request below to start building your friends list.
          </p>
        ) : (
          <div className="mt-3 max-h-[340px] overflow-y-auto overscroll-contain scroll-smooth pr-1 grid grid-cols-1 md:grid-cols-2 gap-3">
            {friends.map((p) => (
              <div
                key={p.user_id}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl border border-[#E4E6EB] dark:border-white/10 bg-white/60 dark:bg-white/5 p-3 hover:border-[#0866FF]/40 transition-colors min-w-0"
              >
                <button
                  type="button"
                  onClick={() => onViewProfile && onViewProfile(p)}
                  className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                >
                  <img
                    src={p.profile_pic}
                    alt={p.first_name}
                    className="h-10 w-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#1C1E21] dark:text-white truncate hover:text-[#0866FF]">
                      {p.first_name} {p.last_name}
                    </p>
                    <p className="text-[11px] text-[#65676B] dark:text-slate-400 truncate">
                      Friend
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMessageUser(p)}
                    className="inline-flex items-center gap-1 rounded-xl neon-gradient-btn px-3 py-1.5 text-xs"
                  >
                    <ChatBubbleOvalLeftEllipsisIcon className="h-3.5 w-3.5" />
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUnfriend(p)}
                    title="Unfriend"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/40 transition-colors"
                  >
                    <UserMinusIcon className="h-3.5 w-3.5" />
                    Unfriend
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBlock(p)}
                    title="Block user"
                    className="rounded-xl border border-slate-200 dark:border-white/10 p-1.5 text-slate-500 dark:text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 transition-colors"
                  >
                    <NoSymbolIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Discover People — Smoothly Scrollable Suggestions Container */}
      <div className="rounded-2xl glass-card p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#1C1E21] dark:text-white">
            People You May Know ({others.length})
          </h3>
          {others.length > 4 && (
            <span className="text-[11px] font-semibold text-[#0866FF] dark:text-blue-400">
              Scroll to explore ↓
            </span>
          )}
        </div>
        {others.length === 0 ? (
          <p className="mt-2 text-xs text-[#65676B] dark:text-slate-400">
            No more suggestions right now.
          </p>
        ) : (
          <div className="mt-3 max-h-[420px] overflow-y-auto overscroll-contain scroll-smooth pr-1 space-y-2.5">
            {others.map((p) => (
              <div
                key={p.user_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E4E6EB] dark:border-white/10 bg-white/60 dark:bg-white/5 p-3 hover:border-[#0866FF]/40 hover:bg-white/80 dark:hover:bg-white/10 transition-all"
              >
                <button
                  type="button"
                  onClick={() => onViewProfile && onViewProfile(p)}
                  className="flex items-center gap-3 min-w-0 text-left flex-1"
                >
                  <img
                    src={p.profile_pic}
                    alt={p.first_name}
                    className="h-10 w-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1C1E21] dark:text-white truncate hover:text-[#0866FF]">
                      {p.first_name} {p.last_name}
                    </p>
                    <p className="text-xs text-[#65676B] dark:text-slate-400 truncate">
                      {p.bio || "Like Gram member"}
                    </p>
                  </div>
                </button>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMessageUser(p)}
                    className="rounded-xl bg-[#E7F3FF] dark:bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-white/20 transition-colors"
                  >
                    Message
                  </button>
                  {p.relation === "sent" ? (
                    <button
                      type="button"
                      onClick={() => handleRespond(p.request_id, "cancel", p.first_name)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#F0F2F5] dark:bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#65676B] dark:text-slate-300"
                    >
                      <ClockIcon className="h-3.5 w-3.5" />
                      Requested
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSend(p)}
                      className="inline-flex items-center gap-1 rounded-xl neon-gradient-btn px-3.5 py-1.5 text-xs"
                    >
                      <UserPlusIcon className="h-3.5 w-3.5" />
                      Add Friend
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleBlock(p)}
                    title="Block user"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 transition-colors"
                  >
                    <NoSymbolIcon className="h-3.5 w-3.5" />
                    Block
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Blocked Users Section */}
      {blockedUsers.length > 0 && (
        <div className="rounded-2xl glass-card p-4 sm:p-5">
          <h3 className="text-sm font-bold text-[#1C1E21] dark:text-white">
            Blocked Users ({blockedUsers.length})
          </h3>
          <div className="mt-3 space-y-2.5">
            {blockedUsers.map((b) => (
              <div
                key={b.user_id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E6EB] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-3"
              >
                <div className="flex items-center gap-2.5">
                  <img
                    src={b.profile_pic}
                    alt={b.first_name}
                    className="h-9 w-9 rounded-full object-cover opacity-75"
                  />
                  <span className="text-xs font-bold text-[#1C1E21] dark:text-white">
                    {b.first_name} {b.last_name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(b)}
                  className="rounded-lg bg-[#E4E6EB] dark:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-[#1C1E21] dark:text-white hover:bg-[#D8DADF] dark:hover:bg-slate-600 transition-colors"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
