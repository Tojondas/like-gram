import { useEffect, useState } from "react";
import {
  XMarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TrashIcon,
  EyeIcon,
} from "@heroicons/react/24/outline";
import { deleteStoryCall, recordStoryViewCall } from "../../api/storyHandler";
import { toast } from "react-toastify";

export default function StoryViewerModal({
  stories = [],
  initialIndex = 0,
  currentUserId,
  onClose,
  onDeleted,
  onViewed,
}) {
  const [index, setIndex] = useState(initialIndex);
  const [showViewers, setShowViewers] = useState(false);

  useEffect(() => {
    setIndex(initialIndex);
    setShowViewers(false);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 sm:p-4">
      <div className="relative flex h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-slate-950 text-white shadow-2xl border border-slate-800">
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

        {/* Caption & Owner Viewers Bar */}
        <div className="bg-black/80 px-4 py-3 z-20 space-y-2">
          {story.media_type !== "text" && story.caption && (
            <p className="text-center text-sm text-white">{story.caption}</p>
          )}

          {isOwner && (
            <div>
              <button
                type="button"
                onClick={() => setShowViewers((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-blue-200"
              >
                <EyeIcon className="h-4 w-4" />
                Seen by {viewers.length} {viewers.length === 1 ? "person" : "people"}
              </button>

              {showViewers && (
                <div className="mt-2 max-h-32 overflow-y-auto rounded-xl bg-slate-900 p-2 space-y-1.5">
                  {viewers.length === 0 ? (
                    <p className="text-xs text-slate-400">No views yet.</p>
                  ) : (
                    viewers.map((v) => (
                      <div key={v.viewer_id} className="flex items-center gap-2">
                        <img
                          src={v.profile_pic}
                          alt={v.first_name}
                          className="h-6 w-6 rounded-full object-cover"
                        />
                        <span className="text-xs font-medium text-white">
                          {v.first_name} {v.last_name}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
