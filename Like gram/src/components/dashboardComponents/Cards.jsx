import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  HeartIcon as HeartOutline,
  ChatBubbleLeftRightIcon,
  BookmarkIcon as BookmarkOutline,
  TrashIcon,
  PaperAirplaneIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  NoSymbolIcon,
  ShareIcon,
  ArrowDownTrayIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  HeartIcon as HeartSolid,
  BookmarkIcon as BookmarkSolid,
} from "@heroicons/react/24/solid";
import {
  toggleLikeCall,
  toggleBookmarkCall,
  addCommentCall,
  deletePostCall,
} from "../../api/postHandler";
import { sanitizeMediaUrl } from "../../lib/security";
import { toast } from "react-toastify";

export default function Cards({
  data,
  user,
  onPostUpdated,
  onPostDeleted,
  onMessageUser,
  onBlockUser,
  onViewProfile,
}) {
  const [isReadMore, setIsReadMore] = useState(true);
  const [isCommentVisible, setIsCommentVisible] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null); // { comment_id, name }
  const [replyText, setReplyText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [viewerOpen, setViewerOpen] = useState(false);
  const [showHeartAnim, setShowHeartAnim] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const lastTapRef = useRef(0);
  const clickTimerRef = useRef(null);
  const heartTimerRef = useRef(null);
  const likeInFlightRef = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!viewerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setViewerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [viewerOpen]);

  const description = data.description || "";
  const canDelete = user && (user.user_id === data.user_id || user.role === "admin");
  const isOtherUser = user && user.user_id !== data.user_id;

  const rawDate = String(data.created_at || "");
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(rawDate);
  const parsedDate = rawDate ? new Date(hasTz ? rawDate : `${rawDate}Z`) : new Date();
  const createdDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const formattedDate = createdDate.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const getRelativeTime = () => {
    const diffSec = Math.max(0, Math.floor((nowTick - createdDate.getTime()) / 1000));
    if (diffSec < 60) return "Just now";
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };
  const relativeTime = getRelativeTime();

  const handleLike = async () => {
    if (likeInFlightRef.current) return;
    likeInFlightRef.current = true;
    const prevLiked = Boolean(data.liked_by_me);
    const prevLikes = data.likes || 0;
    const nextLiked = !prevLiked;
    const nextLikes = Math.max(0, prevLikes + (nextLiked ? 1 : -1));
    onPostUpdated(data.post_id, { liked_by_me: nextLiked, likes: nextLikes });

    try {
      const res = await toggleLikeCall(data.post_id);
      if (res?.status) {
        onPostUpdated(data.post_id, {
          liked_by_me: res.liked,
          likes: res.likes,
        });
      } else {
        onPostUpdated(data.post_id, {
          liked_by_me: prevLiked,
          likes: prevLikes,
        });
        toast.error(res?.message || "Could not update like");
      }
    } finally {
      likeInFlightRef.current = false;
    }
  };

  const handleDoubleTapLike = async () => {
    setShowHeartAnim(true);
    if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    heartTimerRef.current = setTimeout(() => setShowHeartAnim(false), 750);

    // Never unlike or send duplicate like requests on double-tap
    if (data.liked_by_me || likeInFlightRef.current) return;
    likeInFlightRef.current = true;
    const prevLikes = data.likes || 0;
    onPostUpdated(data.post_id, { liked_by_me: true, likes: prevLikes + 1 });

    try {
      const res = await toggleLikeCall(data.post_id);
      if (res?.status) {
        onPostUpdated(data.post_id, {
          liked_by_me: res.liked,
          likes: res.likes,
        });
      } else {
        onPostUpdated(data.post_id, {
          liked_by_me: false,
          likes: prevLikes,
        });
        toast.error(res?.message || "Could not update like");
      }
    } finally {
      likeInFlightRef.current = false;
    }
  };

  const handleMediaClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      lastTapRef.current = 0;
      handleDoubleTapLike();
    } else {
      lastTapRef.current = now;
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
      clickTimerRef.current = setTimeout(() => {
        clickTimerRef.current = null;
        setViewerOpen(true);
      }, 260);
    }
  };

  const safeImageUrl = sanitizeMediaUrl(data.pictureUrl);

  const handleDownloadImage = async () => {
    if (!safeImageUrl || downloading) return;
    setDownloading(true);
    const filename = `likegram-post-${data.post_id || "image"}.jpg`;
    try {
      if (safeImageUrl.startsWith("data:")) {
        const a = document.createElement("a");
        a.href = safeImageUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.success("Image saved!");
      } else {
        const response = await fetch(safeImageUrl, { mode: "cors" });
        if (!response.ok) throw new Error("Download failed");
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        toast.success("Image saved!");
      }
    } catch {
      window.open(safeImageUrl, "_blank", "noopener,noreferrer");
      toast.info("Opened original image in a new tab.");
    } finally {
      setDownloading(false);
    }
  };

  const handleSharePost = async () => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(data.post_id)}`;
    const shareTitle = `${data.first_name || "Like Gram"} ${data.last_name || ""}`.trim();
    const shareText = description
      ? description.slice(0, 140)
      : `Check out this post on Like Gram`;

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Post link copied!");
    } catch {
      toast.info(shareUrl);
    }
  };

  const handleBookmark = async () => {
    const nextSaved = !data.saved_by_me;
    const nextCount = Math.max(0, (data.saved || 0) + (nextSaved ? 1 : -1));
    onPostUpdated(data.post_id, { saved_by_me: nextSaved, saved: nextCount });

    const res = await toggleBookmarkCall(data.post_id);
    if (res?.status) {
      onPostUpdated(data.post_id, {
        saved_by_me: res.saved,
        saved: res.saved_count,
      });
    } else {
      onPostUpdated(data.post_id, {
        saved_by_me: data.saved_by_me,
        saved: data.saved,
      });
      toast.error(res?.message || "Could not update bookmark");
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSendingComment(true);
    const res = await addCommentCall(data.post_id, commentText.trim(), null);
    setSendingComment(false);

    if (res?.status && res.comment) {
      const nextComments = [...(data.comments_list || []), res.comment];
      onPostUpdated(data.post_id, {
        comments_list: nextComments,
        comments: nextComments.length,
      });
      setCommentText("");
    } else {
      toast.error(res?.message || "Failed to add comment");
    }
  };

  const handleAddReply = async (e, parentCommentId) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSendingComment(true);
    const res = await addCommentCall(data.post_id, replyText.trim(), parentCommentId);
    setSendingComment(false);

    if (res?.status && res.comment) {
      const nextComments = [...(data.comments_list || []), res.comment];
      onPostUpdated(data.post_id, {
        comments_list: nextComments,
        comments: nextComments.length,
      });
      setReplyText("");
      setReplyingTo(null);
    } else {
      toast.error(res?.message || "Failed to add reply");
    }
  };

  const handleDelete = async () => {
    const res = await deletePostCall(data.post_id);
    if (res?.status) {
      toast.success("Post deleted");
      onPostDeleted(data.post_id);
    } else {
      toast.error(res?.message || "Failed to delete post");
    }
  };

  return (
    <article
      id={`post-${data.post_id}`}
      className="overflow-hidden rounded-none sm:rounded-2xl glass-card glass-card-hover border-x-0 sm:border-x p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() =>
            onViewProfile &&
            onViewProfile({
              user_id: data.user_id,
              first_name: data.first_name,
              last_name: data.last_name,
              profile_pic: data.profile_pic,
            })
          }
          className="flex min-w-0 flex-1 items-center gap-3 text-left group"
        >
          <div className="story-ring p-0.5 rounded-full shrink-0">
            <img
              src={sanitizeMediaUrl(
                data.profile_pic,
                `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  `${data.first_name || "U"} ${data.last_name || ""}`
                )}&background=0866FF&color=fff&bold=true`
              )}
              alt={`${data.first_name} ${data.last_name}`}
              className="h-10 w-10 rounded-full object-cover border-2 border-white dark:border-[#0F162B]"
            />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-extrabold text-[#0F172A] dark:text-white group-hover:text-[#0866FF] group-hover:underline leading-snug">
              {data.first_name} {data.last_name}
            </h3>
            <p className="truncate text-xs font-semibold text-[#475569] dark:text-slate-400">
              {relativeTime} · {formattedDate}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {isOtherUser && onMessageUser && (
            <button
              type="button"
              onClick={() =>
                onMessageUser({
                  user_id: data.user_id,
                  first_name: data.first_name,
                  last_name: data.last_name,
                  profile_pic: data.profile_pic,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-[#E7F3FF] dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-[#0866FF] hover:bg-[#DBEAFE] dark:hover:bg-slate-700 transition-colors"
            >
              <ChatBubbleOvalLeftEllipsisIcon className="h-3.5 w-3.5" />
              Message
            </button>
          )}
          {isOtherUser && onBlockUser && (
            <button
              type="button"
              onClick={() => onBlockUser(data.user_id, `${data.first_name} ${data.last_name}`)}
              title="Block user"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 transition-colors"
            >
              <NoSymbolIcon className="h-4 w-4" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              title="Delete post"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {description && (
        <p className="mt-3.5 text-[15.5px] font-medium leading-relaxed text-[#0F172A] dark:text-slate-200 whitespace-pre-line break-words">
          {isReadMore ? description.slice(0, 420) : description}
          {description.length > 420 && (
            <button
              type="button"
              onClick={() => setIsReadMore((prev) => !prev)}
              className="ml-1.5 text-xs font-semibold text-blue-600 hover:underline"
            >
              {isReadMore ? "Read more" : "Show less"}
            </button>
          )}
        </p>
      )}

      {safeImageUrl && (
        <div
          role="button"
          tabIndex={0}
          onClick={handleMediaClick}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setViewerOpen(true);
            }
          }}
          aria-label="View full-screen image (double-tap to like)"
          className="relative mt-3 sm:mt-4 -mx-4 sm:mx-0 overflow-hidden sm:rounded-xl border-y sm:border border-[#E4E6EB] dark:border-neutral-800 bg-[#F8FAFC] dark:bg-black/40 flex items-center justify-center cursor-zoom-in select-none"
        >
          <img
            src={safeImageUrl}
            alt="Post attachment"
            loading="lazy"
            decoding="async"
            draggable={false}
            className="max-h-[520px] w-full object-contain"
          />
          {showHeartAnim && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <HeartSolid className="h-24 w-24 text-white drop-shadow-[0_6px_24px_rgba(228,30,63,0.75)] animate-heart-pop" />
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2F5] dark:border-neutral-800 pt-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleLike}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              data.liked_by_me
                ? "bg-[#E7F3FF] dark:bg-blue-950/60 text-[#0866FF] dark:text-blue-400"
                : "text-[#65676B] dark:text-neutral-300 hover:bg-[#F0F2F5] dark:hover:bg-neutral-800"
            }`}
          >
            {data.liked_by_me ? (
              <HeartSolid className="h-4 w-4 text-[#0866FF] dark:text-blue-400" />
            ) : (
              <HeartOutline className="h-4 w-4" />
            )}
            <span>{data.likes}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCommentVisible((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              isCommentVisible
                ? "bg-[#E7F3FF] dark:bg-blue-950/60 text-[#0866FF] dark:text-blue-400"
                : "text-[#65676B] dark:text-neutral-300 hover:bg-[#F0F2F5] dark:hover:bg-neutral-800"
            }`}
          >
            <ChatBubbleLeftRightIcon className="h-4 w-4" />
            <span>{data.comments}</span>
          </button>

          <button
            type="button"
            onClick={handleSharePost}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#65676B] dark:text-neutral-300 hover:bg-[#F0F2F5] dark:hover:bg-neutral-800 transition"
          >
            <ShareIcon className="h-4 w-4" />
            <span>Share</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleBookmark}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            data.saved_by_me
              ? "bg-[#E7F3FF] dark:bg-blue-950/60 text-[#0866FF] dark:text-blue-400"
              : "text-[#65676B] dark:text-neutral-300 hover:bg-[#F0F2F5] dark:hover:bg-neutral-800"
          }`}
        >
          {data.saved_by_me ? (
            <BookmarkSolid className="h-4 w-4 text-[#0866FF] dark:text-blue-400" />
          ) : (
            <BookmarkOutline className="h-4 w-4" />
          )}
          <span>{data.saved_by_me ? "Saved" : "Save"}</span>
        </button>
      </div>

      {isCommentVisible && (
        <div className="mt-4 space-y-3 border-t border-[#E2E8F0] dark:border-neutral-800 pt-4">
          {data.comments_list && data.comments_list.length > 0 ? (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {data.comments_list
                .filter((c) => !c.parent_id)
                .map((c) => {
                  const replies = data.comments_list.filter(
                    (r) => r.parent_id === c.comment_id
                  );
                  const isReplyingHere = replyingTo?.comment_id === c.comment_id;
                  return (
                    <div key={c.comment_id} className="space-y-2">
                      <div className="flex items-start gap-2.5 rounded-xl bg-[#F0F7FF] dark:bg-neutral-900 p-3 border border-[#DCE6F7] dark:border-neutral-800">
                        <img
                          src={sanitizeMediaUrl(c.profile_pic)}
                          alt={c.first_name}
                          className="h-7 w-7 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                              {c.first_name} {c.last_name}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingTo(
                                  isReplyingHere
                                    ? null
                                    : {
                                        comment_id: c.comment_id,
                                        name: `${c.first_name} ${c.last_name}`.trim(),
                                      }
                                );
                                setReplyText("");
                              }}
                              className="text-[11px] font-semibold text-[#0866FF] hover:underline"
                            >
                              {isReplyingHere ? "Cancel" : "Reply"}
                            </button>
                          </div>
                          <p className="mt-0.5 text-xs text-[#334155] dark:text-neutral-200 break-words">
                            {c.content}
                          </p>
                        </div>
                      </div>

                      {/* Nested Replies */}
                      {replies.length > 0 && (
                        <div className="ml-6 space-y-2 border-l-2 border-[#BFDBFE] dark:border-blue-800 pl-3">
                          {replies.map((r) => (
                            <div
                              key={r.comment_id}
                              className="flex items-start gap-2 rounded-xl bg-[#F8FAFC] dark:bg-neutral-900/70 p-2.5 border border-[#E2E8F0] dark:border-neutral-800"
                            >
                              <img
                                src={sanitizeMediaUrl(r.profile_pic)}
                                alt={r.first_name}
                                className="h-6 w-6 rounded-md object-cover shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                                  {r.first_name} {r.last_name}
                                </span>
                                <p className="mt-0.5 text-xs text-[#334155] dark:text-neutral-200 break-words">
                                  {r.content}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Inline Reply Input */}
                      {isReplyingHere && (
                        <form
                          onSubmit={(e) => handleAddReply(e, c.comment_id)}
                          className="ml-6 flex items-center gap-2"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder={`Reply to ${replyingTo.name}...`}
                            className="flex-1 rounded-xl border border-[#BFDBFE] dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs text-[#0F172A] dark:text-white placeholder-[#64748B] focus:border-[#0866FF] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={sendingComment}
                            className="rounded-xl bg-[#0866FF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0756DB] disabled:opacity-50"
                          >
                            Reply
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
            </div>
          ) : (
            <p className="text-xs text-[#64748B] dark:text-neutral-400">No comments yet. Write the first reply!</p>
          )}

          <form onSubmit={handleAddComment} className="flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 rounded-xl border border-[#BFDBFE] dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2 text-xs text-[#0F172A] dark:text-white placeholder-[#64748B] focus:border-[#0866FF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sendingComment}
              className="rounded-xl bg-[#0866FF] p-2.5 text-white hover:bg-[#0756DB] transition disabled:opacity-50"
            >
              <PaperAirplaneIcon className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
      {viewerOpen &&
        safeImageUrl &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Full-screen image viewer"
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewerOpen(false);
            }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/95 p-3 sm:p-6"
          >
            <div className="flex w-full max-w-5xl items-center justify-between gap-3 pb-3 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {data.first_name} {data.last_name}
                </p>
                <p className="text-[11px] text-white/70">
                  {relativeTime} · {formattedDate}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownloadImage}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50 transition"
                >
                  <ArrowDownTrayIcon className="h-4 w-4" />
                  <span>{downloading ? "Saving..." : "Download"}</span>
                </button>
                <button
                  type="button"
                  aria-label="Close image viewer"
                  onClick={() => setViewerOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setViewerOpen(false);
              }}
              className="flex flex-1 w-full items-center justify-center overflow-hidden"
            >
              <img
                src={safeImageUrl}
                alt="Full-screen post view"
                className="max-h-[82dvh] max-w-[94vw] rounded-lg object-contain select-none"
              />
            </div>
          </div>,
          document.body
        )}
    </article>
  );
}
