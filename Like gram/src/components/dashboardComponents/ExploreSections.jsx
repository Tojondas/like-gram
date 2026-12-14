import { useState } from "react";
import {
  BellIcon,
  UserGroupIcon,
  ShoppingBagIcon,
  ClockIcon,
  CheckCircleIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { toast } from "react-toastify";

const NOTIF_TITLES = {
  friend_request: "Friend Request",
  friend_accepted: "Request Accepted",
  message: "New Message",
  incoming_call: "Incoming Call",
  missed_call: "Missed Call",
  like: "Post Like",
  comment: "New Comment",
  story_view: "Story View",
  story_reaction: "Story Activity",
  general: "Account Update",
};

export function NotificationsView({
  notifications,
  onMarkAllRead,
  onMarkOneRead,
  onClearAll,
  onActionClick,
  soundEnabled = true,
  onToggleSound,
}) {
  const [filter, setFilter] = useState("all"); // all | unread
  const unreadCount = notifications.filter((n) => n.unread).length;
  const visible =
    filter === "unread" ? notifications.filter((n) => n.unread) : notifications;

  const getActionLabel = (type) => {
    if (type === "friend_request" || type === "friend_accepted") return "Friends";
    if (type === "message" || type === "missed_call" || type === "incoming_call") return "Chat";
    return "View";
  };

  return (
    <div className="rounded-none sm:rounded-2xl glass-card border-x-0 sm:border-x p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E4E6EB] dark:border-white/10">
        <div className="flex items-center gap-2">
          <BellIcon className="h-5 w-5 text-[#0866FF]" />
          <h2 className="text-base font-extrabold text-[#1C1E21] dark:text-white">
            Notification Center
          </h2>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#E41E3F] px-2 py-0.5 text-[11px] font-bold text-white">
              {unreadCount} unread
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                soundEnabled
                  ? "bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF] dark:text-blue-400"
                  : "bg-[#F0F2F5] dark:bg-white/10 text-[#65676B] dark:text-slate-400"
              }`}
            >
              {soundEnabled ? (
                <SpeakerWaveIcon className="h-4 w-4" />
              ) : (
                <SpeakerXMarkIcon className="h-4 w-4" />
              )}
              {soundEnabled ? "Sound On" : "Sound Off"}
            </button>
          )}
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 rounded-xl bg-[#E7F3FF] dark:bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-white/20 transition"
          >
            <CheckCircleIcon className="h-4 w-4" />
            Mark all read
          </button>
          {onClearAll && notifications.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-xl bg-red-50 dark:bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition"
            >
              <TrashIcon className="h-4 w-4" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* All / Unread Filter Pills */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
            filter === "all"
              ? "bg-[#0866FF] dark:bg-[#3B82F6] text-white"
              : "bg-[#F0F2F5] dark:bg-[#1E2B40] text-[#65676B] dark:text-[#B6C2D2] dark:border dark:border-[#2B3B52]"
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("unread")}
          className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
            filter === "unread"
              ? "bg-[#0866FF] dark:bg-[#3B82F6] text-white"
              : "bg-[#F0F2F5] dark:bg-[#1E2B40] text-[#65676B] dark:text-[#B6C2D2] dark:border dark:border-[#2B3B52]"
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      <div className="mt-3 max-h-[62dvh] overflow-y-auto overscroll-contain scroll-smooth divide-y divide-[#F0F2F5] dark:divide-white/10">
        {visible.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#65676B] dark:text-slate-400">
            {filter === "unread" ? "No unread notifications." : "You are all caught up!"}
          </p>
        ) : (
          visible.map((n) => (
            <div
              key={n.id}
              onClick={() => n.unread && onMarkOneRead && onMarkOneRead(n)}
              className={`flex items-start justify-between gap-3 py-3 px-2.5 rounded-xl transition cursor-pointer ${
                n.unread
                  ? "bg-[#E7F3FF]/50 dark:bg-[#0866FF]/15 hover:bg-[#E7F3FF]/80 dark:hover:bg-[#0866FF]/25"
                  : "hover:bg-black/5 dark:hover:bg-white/5"
              }`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <img
                  src={n.avatar}
                  alt={n.actor}
                  className="h-10 w-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#0866FF] dark:text-blue-400">
                      {NOTIF_TITLES[n.type] || "Notification"}
                    </span>
                    {n.unread && (
                      <span className="h-2 w-2 rounded-full bg-[#0866FF] shrink-0" />
                    )}
                  </div>
                  <p className="text-sm text-[#1C1E21] dark:text-slate-100 mt-0.5">
                    <span className="font-bold">{n.actor}</span> {n.text}
                  </p>
                  <span className="text-xs font-medium text-[#65676B] dark:text-slate-400">
                    {n.time}
                  </span>
                </div>
              </div>

              {onActionClick && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (n.unread && onMarkOneRead) onMarkOneRead(n);
                    onActionClick(n);
                  }}
                  className="shrink-0 rounded-xl bg-[#E7F3FF] dark:bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-white/20 transition"
                >
                  {getActionLabel(n.type)}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function GroupsView() {
  const [joinedIds, setJoinedIds] = useState([1, 2]);
  const groups = [
    { id: 1, name: "Tech Community", members: "12.4K members", topic: "Software, AI & Web Dev" },
    { id: 2, name: "Like Gram Official", members: "48.2K members", topic: "Platform updates & tips" },
    { id: 3, name: "Photography Club", members: "8.9K members", topic: "Share your best clicks" },
    { id: 4, name: "Study Group", members: "5.1K members", topic: "Daily study & coding prep" },
    { id: 5, name: "Gaming Zone", members: "19.7K members", topic: "Esports, streams & reviews" },
  ];

  const toggleJoin = (g) => {
    const isJoined = joinedIds.includes(g.id);
    setJoinedIds((prev) =>
      isJoined ? prev.filter((id) => id !== g.id) : [...prev, g.id]
    );
    toast.success(isJoined ? `Left ${g.name}` : `Joined ${g.name}!`);
  };

  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-[#F0F2F5]">
        <UserGroupIcon className="h-5 w-5 text-[#0866FF]" />
        <h2 className="text-base font-bold text-[#1C1E21]">Groups &amp; Shortcuts</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {groups.map((g) => {
          const isJoined = joinedIds.includes(g.id);
          return (
            <div
              key={g.id}
              className="rounded-xl border border-[#E4E6EB] bg-[#F8F9FA] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <h3 className="text-sm font-bold text-[#1C1E21]">{g.name}</h3>
                <p className="text-xs text-[#65676B] mt-0.5">{g.members}</p>
                <p className="text-xs text-[#1C1E21] mt-2">{g.topic}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleJoin(g)}
                className={`w-full rounded-lg py-2 text-xs font-semibold transition ${
                  isJoined
                    ? "bg-[#E4E6EB] text-[#1C1E21] hover:bg-[#D8DADF]"
                    : "bg-[#0866FF] text-white hover:bg-[#0756DB]"
                }`}
              >
                {isJoined ? "Joined ✓" : "Join Group"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MarketplaceView({ onContactSeller }) {
  const items = [
    {
      id: 1,
      title: "Sony Alpha Mirrorless Camera",
      price: "$680",
      location: "Kolkata",
      seller: { user_id: 101, first_name: "Riya", last_name: "Das", profile_pic: "https://ui-avatars.com/api/?name=Riya+Das&background=dbeafe&color=1d4ed8&bold=true&size=128" },
    },
    {
      id: 2,
      title: "Mechanical Gaming Keyboard",
      price: "$75",
      location: "Delhi",
      seller: { user_id: 102, first_name: "Arjun", last_name: "Sen", profile_pic: "https://ui-avatars.com/api/?name=Arjun+Sen&background=e0f2fe&color=0369a1&bold=true&size=128" },
    },
    {
      id: 3,
      title: "Minimalist Study Desk Lamp",
      price: "$32",
      location: "Mumbai",
      seller: { user_id: 103, first_name: "Neha", last_name: "Roy", profile_pic: "https://ui-avatars.com/api/?name=Neha+Roy&background=eff6ff&color=1e40af&bold=true&size=128" },
    },
    {
      id: 4,
      title: "Wireless Studio Headphones",
      price: "$120",
      location: "Bengaluru",
      seller: { user_id: 2, first_name: "Alex", last_name: "Rivera", profile_pic: "https://ui-avatars.com/api/?name=Alex+Rivera&background=dbeafe&color=1d4ed8&bold=true&size=128" },
    },
  ];

  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-[#F0F2F5]">
        <ShoppingBagIcon className="h-5 w-5 text-[#0866FF]" />
        <h2 className="text-base font-bold text-[#1C1E21]">Marketplace</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-[#E4E6EB] bg-white p-4 flex flex-col justify-between gap-3 hover:shadow-sm transition"
          >
            <div>
              <div className="text-base font-extrabold text-[#0866FF]">{item.price}</div>
              <h3 className="text-sm font-bold text-[#1C1E21] mt-1">{item.title}</h3>
              <p className="text-xs text-[#65676B] mt-0.5">
                {item.location} · Listed by {item.seller.first_name} {item.seller.last_name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onContactSeller(item.seller)}
              className="w-full rounded-lg bg-[#E7F3FF] py-2 text-xs font-semibold text-[#0866FF] hover:bg-[#DBEAFE] transition"
            >
              Message Seller
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MemoriesView({ posts }) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-[#F0F2F5]">
        <ClockIcon className="h-5 w-5 text-[#0866FF]" />
        <h2 className="text-base font-bold text-[#1C1E21]">Memories</h2>
      </div>

      {posts.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#65676B]">
          No memories yet. Share your first post to look back on later!
        </p>
      ) : (
        <div className="space-y-3">
          {posts.slice(0, 3).map((p) => (
            <div
              key={p.post_id}
              className="rounded-xl border border-[#E4E6EB] bg-[#F0F2F5]/60 p-4"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0866FF]">
                Recent Moment
              </p>
              <p className="mt-1.5 text-sm text-[#1C1E21]">{p.description}</p>
              <p className="mt-2 text-xs text-[#65676B]">
                Posted by {p.first_name} {p.last_name} · {p.likes} likes
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
