import { useEffect, useState } from "react";
import {
  XMarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TrashIcon,
  EyeIcon,
  PaperAirplaneIcon,
} from "@heroicons/react/24/outline";
import {
  deleteStoryCall,
  reactToStoryCall,
  recordStoryViewCall,
} from "../../api/storyHandler";
import { toast } from "react-toastify";

const QUICK_REACTIONS = ["❤️", "😂", "😮", "🔥", "👏"];

export default function StoryViewerModal({
  stories = [],
  initialIndex = 0,
  currentUserId,
  onClose,
  onDeleted,
  onViewed,
  onReacted,
}) {
  const [index, setIndex] = useState(initialIndex);
  const [showViewers, setShowViewers] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    setIndex(initialIndex);
    setShowViewers(false);
    setReplyText("");
  }, [initialIndex]);

  const story = stories[index];

  useEffect(() => {
    if (!story) return;
    if (String(story.user_id) !== String(currentUserId)) {
      recordStoryViewCall(story.id);
      onViewed && onViewed(story.id);
    }
  }, [story?.id]);

  if (!story) return null;

  const isOwner = String(story.user_id) === String(currentUserId);
  const viewers = story.views || [];
  const reactions = story.reactions || [];

  const handleDelete = async () => {
    if (!window.confirm("Delete this story?")) return;
    const res = await deleteStoryCall(story.id);
    if (res?.status) {
      toast.success("Story deleted");
      onDeleted && onDeleted(story.id);
      if (stories.length <= 1) {
        onClose();
      } else {
        setIndex((i) => Math.max(0, Math.min(i, stories.length - 2)));
      }
    } else {
      toast.error(res?.message || "Could not delete story");
    }
  };

  const handleQuickReact = async (emoji) => {
    const res = await reactToStoryCall(story.id, { reaction: emoji });
    if (res?.status) {
      toast.success(`Reacted ${emoji} to story`);
      onReacted && onReacted();
    } else {
      toast.error(res?.message || "Could not send reaction");
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSendingReply(true);
    const res = await reactToStoryCall(story.id, { reply_text: replyText.trim() });
    setSendingReply(false);
    if (res?.status) {
      toast.success("Reply sent!");
      setReplyText("");
      onReacted && onReacted();
    } else {
      toast.error(res?.message || "Could not send reply");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 sm:p-4">
      <div className="relative flex h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-slate-950 text-white shadow-2xl border border-slate-800">
        {/* Progress Bars */}
        <div className="flex gap-1 px-3 pt-3 z-20">
          {stories.map((s, idx) => (
            <div
              key={s.id}
              className={`h-1 flex-1 rounded-full ${
                idx <= index ? "bg-white" : "bg-white/30"
              }`}
            />
          ))}
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={story.profile_pic}
              alt={story.first_name}
              className="h-9 w-9 rounded-full object-cover border border-white/40 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {story.first_name} {story.last_name}
              </div>
              <div className="text-[11px] text-slate-300 capitalize">
                {story.privacy} · {new Date(story.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={handleDelete}
                title="Delete story"
                className="rounded-full bg-white/10 p-2 text-red-400 hover:bg-red-500/20"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Media Content */}
        <div className="relative flex-1 flex items-center justify-center overflow-hidden">
          {story.media_type === "image" && story.media_url ? (
            <img
              src={story.media_url}
              alt="Story"
              className="max-h-full w-full object-contain"
            />
          ) : story.media_type === "video" && story.media_url ? (
            <video
              src={story.media_url}
              controls
              autoPlay
              playsInline
              className="max-h-full w-full object-contain"
            />
          ) : (
            <div
              style={{ backgroundColor: story.bg_color || "#0866FF" }}
              className="flex h-full w-full items-center justify-center p-8 text-center text-xl font-bold leading-relaxed"
            >
              {story.caption}
            </div>
          )}

          {/* Prev / Next Controls */}
          {index > 0 && (
            <button
              type="button"
              onClick={() => setIndex((i) => i - 1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/80"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
          )}
          {index < stories.length - 1 && (
            <button
              type="button"
              onClick={() => setIndex((i) => i + 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/80"
            >
              <ChevronRightIcon className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Caption, Reactions, Replies & Owner Viewers */}
        <div className="bg-black/85 px-4 py-3 z-20 space-y-2.5 border-t border-slate-800">
          {story.media_type !== "text" && story.caption && (
            <p className="text-center text-sm text-white">{story.caption}</p>
          )}

          {isOwner ? (
            <div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowViewers((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-blue-200"
                >
                  <EyeIcon className="h-4 w-4" />
                  Seen by {viewers.length} {viewers.length === 1 ? "person" : "people"} ·{" "}
                  {reactions.length} replies/reactions
                </button>
              </div>

              {showViewers && (
                <div className="mt-2 max-h-36 overflow-y-auto rounded-xl bg-slate-900 p-2.5 space-y-2">
                  {viewers.length === 0 && reactions.length === 0 ? (
                    <p className="text-xs text-slate-400">No views or reactions yet.</p>
                  ) : (
                    <>
                      {viewers.map((v) => (
                        <div key={`view-${v.viewer_id}`} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <img
                              src={v.profile_pic}
                              alt={v.first_name}
                              className="h-6 w-6 rounded-full object-cover"
                            />
                            <span className="text-xs font-medium text-white">
                              {v.first_name} {v.last_name}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400">Viewed</span>
                        </div>
                      ))}
                      {reactions.map((r) => (
                        <div key={`react-${r.id}`} className="flex items-center justify-between gap-2 border-t border-slate-800 pt-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={r.profile_pic}
                              alt={r.first_name}
                              className="h-6 w-6 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="text-xs font-semibold text-white">
                                {r.first_name}:
                              </span>{" "}
                              <span className="text-xs text-slate-200">
                                {r.reaction} {r.reply_text}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleQuickReact(emoji)}
                    className="rounded-full bg-white/10 px-2.5 py-1 text-base hover:bg-white/20 active:scale-95 transition"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <form onSubmit={handleSendReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${story.first_name}'s story...`}
                  className="flex-1 rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0866FF]"
                />
                <button
                  type="submit"
                  disabled={sendingReply}
                  className="rounded-full bg-[#0866FF] p-2 text-white hover:bg-[#0756DB] disabled:opacity-50"
                >
                  <PaperAirplaneIcon className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
