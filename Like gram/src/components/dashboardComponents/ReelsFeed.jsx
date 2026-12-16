import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  HeartIcon,
  ChatBubbleOvalLeftIcon,
  BookmarkIcon,
  ShareIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  PlayIcon,
  PlusIcon,
  EyeIcon,
  TrashIcon,
  PencilSquareIcon,
  PaperAirplaneIcon,
  XMarkIcon,
  CheckIcon,
  FilmIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from "@heroicons/react/24/outline";
import {
  HeartIcon as HeartSolidIcon,
  BookmarkIcon as BookmarkSolidIcon,
  CheckBadgeIcon,
  PlayIcon as PlaySolidIcon,
} from "@heroicons/react/24/solid";
import CreateReelModal from "./CreateReelModal";
import {
  toggleReelLikeCall,
  toggleReelSaveCall,
  addReelCommentCall,
  recordReelViewCall,
  toggleFollowCreatorCall,
  updateReelCaptionCall,
  deleteReelCall,
} from "../../api/reelsHandler";
import { isSupabaseConfigured } from "../../lib/supabase";

const isDemoReelId = (id) => String(id || "").startsWith("demo-reel-");

const CATEGORIES = [
  "For You",
  "Following",
  "Trending",
  "Popular",
  "Recently Uploaded",
];

function formatCompactCount(num = 0) {
  const n = Number(num) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

function ReelCommentsDrawer({
  reel,
  onClose,
  onAddComment,
}) {
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const comments = reel.comments || [];

  const handleSend = async (e) => {
    e.preventDefault();
    const text = commentText.trim();
    if (!text) return;
    setCommentText("");
    const parentId = replyTo?.id || null;
    setReplyTo(null);
    await onAddComment(reel.id, text, parentId);
  };

  const topLevel = comments.filter((c) => !c.parent_id);
  const repliesByParent = comments.reduce((acc, c) => {
    if (c.parent_id) {
      acc[c.parent_id] = acc[c.parent_id] || [];
      acc[c.parent_id].push(c);
    }
    return acc;
  }, {});

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[75%] rounded-t-3xl bg-white dark:bg-[#131D31] border-t border-[#DCE6F7] dark:border-[#24344F] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle & Header */}
        <div className="pt-2.5 pb-3 px-4 border-b border-[#E2E8F0] dark:border-[#24344F] flex items-center justify-between">
          <div className="w-8" />
          <div className="flex flex-col items-center gap-1">
            <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Comments ({comments.length})
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-[#475569] dark:text-slate-300 transition"
            aria-label="Close comments"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
          {topLevel.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#334155] dark:text-slate-200">
                No comments yet
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                Start the conversation!
              </p>
            </div>
          ) : (
            topLevel.map((c) => {
              const name =
                `${c.first_name || ""} ${c.last_name || ""}`.trim() || "User";
              const avatar =
                c.profile_pic ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  name
                )}&background=0866FF&color=fff`;
              const replies = repliesByParent[c.id] || [];
              return (
                <div key={c.id} className="space-y-2">
                  <div className="flex items-start gap-2.5">
                    <img
                      src={avatar}
                      alt={name}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#DCE6F7] dark:border-[#24344F]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {name}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-200 break-words mt-0.5">
                        {c.content}
                      </p>
                      <button
                        type="button"
                        onClick={() => setReplyTo({ id: c.id, name })}
                        className="mt-1 text-[11px] font-semibold text-[#0866FF] dark:text-[#60A5FA] hover:underline"
                      >
                        Reply
                      </button>
                    </div>
                  </div>

                  {replies.length > 0 && (
                    <div className="pl-10 space-y-2">
                      {replies.map((r) => {
                        const rName =
                          `${r.first_name || ""} ${r.last_name || ""}`.trim() ||
                          "User";
                        const rAvatar =
                          r.profile_pic ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            rName
                          )}&background=0866FF&color=fff`;
                        return (
                          <div key={r.id} className="flex items-start gap-2">
                            <img
                              src={rAvatar}
                              alt={rName}
                              className="w-6 h-6 rounded-full object-cover shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                                {rName}
                              </span>
                              <p className="text-xs text-[#334155] dark:text-slate-200 break-words">
                                {r.content}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Comment Form */}
        <form
          onSubmit={handleSend}
          className="p-3 border-t border-[#E2E8F0] dark:border-[#24344F] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2"
        >
          {replyTo && (
            <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-[#E7F3FF] dark:bg-[#1E3A5F] text-xs font-medium text-[#0866FF] dark:text-[#93C5FD]">
              <span>Replying to {replyTo.name}</span>
              <button type="button" onClick={() => setReplyTo(null)}>
                <XMarkIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                replyTo ? `Reply to ${replyTo.name}...` : "Add a comment..."
              }
              className="flex-1 rounded-xl px-3.5 py-2 text-xs sm:text-sm bg-white dark:bg-[#17223B] text-[#0F172A] dark:text-[#F8FAFC] border border-[#DCE6F7] dark:border-[#24344F] focus:outline-none focus:border-[#0866FF]"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="bg-[#0866FF] hover:bg-[#0756DB] text-white p-2.5 rounded-xl disabled:opacity-40 transition"
              aria-label="Send comment"
            >
              <PaperAirplaneIcon className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ReelSlide({
  reel,
  isActive,
  globalMuted,
  onToggleGlobalMute,
  currentUser,
  onReelUpdated,
  onReelDeleted,
  onFollowToggled,
  onAddComment,
  onViewProfile,
  registerSlideRef,
}) {
  const videoRef = useRef(null);
  const tapTimerRef = useRef(null);
  const viewRecordedRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);
  const [editing, setEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(reel.caption || "");
  const [expandedCaption, setExpandedCaption] = useState(false);

  const currentUserId = currentUser?.user_id || currentUser?.id;
  const isOwner = Boolean(currentUserId && currentUserId === reel.user_id);

  const author = reel.author || {};
  const authorName =
    `${author.first_name || ""} ${author.last_name || ""}`.trim() ||
    "LikeGram Creator";
  const authorHandle = `@${authorName.toLowerCase().replace(/\s+/g, "")}`;
  const authorAvatar =
    author.profile_pic ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      authorName
    )}&background=0866FF&color=fff`;

  useEffect(() => {
    setCaptionDraft(reel.caption || "");
  }, [reel.caption]);

  // Sync mute state
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = globalMuted;
    }
  }, [globalMuted]);

  // Auto-play when visible, auto-pause when offscreen
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    if (isActive) {
      vid.muted = globalMuted;
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            setPlaying(true);
          })
          .catch(() => {
            // Browser blocked unmuted autoplay: fall back to muted autoplay
            vid.muted = true;
            onToggleGlobalMute(true);
            vid
              .play()
              .then(() => setPlaying(true))
              .catch(() => setPlaying(false));
          });
      } else {
        setPlaying(!vid.paused);
      }

      if (!viewRecordedRef.current) {
        viewRecordedRef.current = true;
        onReelUpdated(reel.id, { views_count: (reel.views_count || 0) + 1 });
        if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
          recordReelViewCall(reel.id);
        }
      }
    } else {
      vid.pause();
      setPlaying(false);
      setShowComments(false);
    }
  }, [isActive, globalMuted, onReelUpdated, onToggleGlobalMute, reel.id]);

  const handleTogglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid
        .play()
        .then(() => setPlaying(true))
        .catch(() => {});
    } else {
      vid.pause();
      setPlaying(false);
    }
  };

  const triggerLike = (forceLikeOnly = false) => {
    if (forceLikeOnly && reel.isLiked) {
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 700);
      return;
    }
    const nextLiked = !reel.isLiked;
    const nextCount = Math.max(0, (reel.likesCount || 0) + (nextLiked ? 1 : -1));
    onReelUpdated(reel.id, { isLiked: nextLiked, likesCount: nextCount });
    if (nextLiked) {
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 700);
    }
    if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
      toggleReelLikeCall(reel.id, reel.user_id);
    }
  };

  const triggerSave = () => {
    const nextSaved = !reel.isSaved;
    const nextCount = Math.max(0, (reel.saves_count || 0) + (nextSaved ? 1 : -1));
    onReelUpdated(reel.id, { isSaved: nextSaved, saves_count: nextCount });
    if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
      toggleReelSaveCall(reel.id);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?reel=${reel.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${authorName} on LikeGram Reels`,
          text: reel.caption || "Check out this Reel on LikeGram!",
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fall back to clipboard
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleVideoSurfaceClick = () => {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      triggerLike(true);
    } else {
      tapTimerRef.current = setTimeout(() => {
        tapTimerRef.current = null;
        handleTogglePlay();
      }, 220);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const cleaned = captionDraft.trim();
    onReelUpdated(reel.id, { caption: cleaned });
    setEditing(false);
    if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
      await updateReelCaptionCall(reel.id, cleaned);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Remove this Reel?")) return;
    if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
      await deleteReelCall(reel.id);
    }
    onReelDeleted(reel.id);
  };

  return (
    <div
      ref={(el) => registerSlideRef(reel.id, el)}
      data-reel-id={reel.id}
      className="h-full w-full snap-start snap-always flex items-center justify-center shrink-0 sm:py-2"
    >
      {/* Portrait Instagram Reels Stage */}
      <div className="relative w-full max-w-[440px] h-full sm:rounded-3xl overflow-hidden bg-black shadow-2xl border border-white/10 select-none">
        {/* Video */}
        <video
          ref={videoRef}
          src={reel.video_url}
          poster={reel.thumbnail_url || undefined}
          loop
          playsInline
          preload="metadata"
          muted={globalMuted}
          onClick={handleVideoSurfaceClick}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration > 0) {
              setProgress((v.currentTime / v.duration) * 100);
            }
          }}
          className="w-full h-full object-cover cursor-pointer"
        />

        {/* Top subtle gradient + Mute pill */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2">
          <div className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-white text-[11px] font-semibold flex items-center gap-1">
            <EyeIcon className="w-3.5 h-3.5" />
            {formatCompactCount(reel.views_count || 0)}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleGlobalMute(!globalMuted);
            }}
            className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center transition"
            aria-label={globalMuted ? "Unmute" : "Mute"}
          >
            {globalMuted ? (
              <SpeakerXMarkIcon className="w-4 h-4" />
            ) : (
              <SpeakerWaveIcon className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Center Paused Overlay */}
        {!playing && !showComments && (
          <button
            type="button"
            onClick={handleTogglePlay}
            className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center pointer-events-auto transition-transform hover:scale-105"
            aria-label="Play Reel"
          >
            <PlaySolidIcon className="w-8 h-8 ml-1" />
          </button>
        )}

        {/* Double-Tap Heart Animation */}
        {showHeartBurst && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
            <HeartSolidIcon className="w-24 h-24 text-rose-500 drop-shadow-[0_10px_25px_rgba(244,63,94,0.65)] animate-ping" />
          </div>
        )}

        {/* Link Copied Toast */}
        {copiedToast && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/80 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg">
            <CheckIcon className="w-3.5 h-3.5 text-emerald-400" />
            Link copied
          </div>
        )}

        {/* Bottom Gradient Backdrop */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

        {/* Bottom-Left: Creator Info + Caption */}
        <div className="absolute left-4 right-20 bottom-5 z-20 text-white space-y-2.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => onViewProfile && onViewProfile(author)}
              className="flex items-center gap-2.5 text-left group"
            >
              <img
                src={authorAvatar}
                alt={authorName}
                className="w-9 h-9 rounded-full object-cover border-2 border-white/80 group-hover:border-[#0866FF] transition"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-white drop-shadow truncate max-w-[150px]">
                    {authorName}
                  </span>
                  {author.verified && (
                    <CheckBadgeIcon className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-white/75 truncate">
                  {authorHandle}
                </p>
              </div>
            </button>

            {currentUserId !== reel.user_id && (
              <button
                type="button"
                onClick={() => {
                  onFollowToggled(reel.user_id, !reel.isFollowingCreator);
                  if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
                    toggleFollowCreatorCall(reel.user_id);
                  }
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  reel.isFollowingCreator
                    ? "bg-white/15 border-white/40 text-white hover:bg-white/25"
                    : "bg-[#0866FF] border-[#0866FF] text-white hover:bg-[#0756DB]"
                }`}
              >
                {reel.isFollowingCreator ? "Following" : "Follow"}
              </button>
            )}
          </div>

          {editing ? (
            <form onSubmit={handleSaveEdit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
                className="flex-1 rounded-lg bg-black/60 border border-white/30 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#0866FF]"
                placeholder="Edit caption..."
                autoFocus
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-[#0866FF] text-white text-xs font-semibold"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-2 py-1.5 rounded-lg bg-white/15 text-white text-xs"
              >
                Cancel
              </button>
            </form>
          ) : (
            reel.caption && (
              <p
                onClick={() => setExpandedCaption((v) => !v)}
                className={`text-xs sm:text-sm text-white/95 leading-snug drop-shadow cursor-pointer ${
                  expandedCaption ? "" : "line-clamp-2"
                }`}
              >
                {reel.caption}
              </p>
            )
          )}

          {Array.isArray(reel.hashtags) && reel.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {reel.hashtags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] font-semibold text-[#93C5FD]"
                >
                  #{String(tag).replace(/^#/, "")}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right-Side Vertical Action Rail (Instagram Reels Style) */}
        <div className="absolute right-3 bottom-5 z-20 flex flex-col items-center gap-4 text-white">
          {/* Like */}
          <button
            type="button"
            onClick={() => triggerLike(false)}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-sm flex items-center justify-center transition group-active:scale-90">
              {reel.isLiked ? (
                <HeartSolidIcon className="w-6 h-6 text-rose-500" />
              ) : (
                <HeartIcon className="w-6 h-6 text-white" />
              )}
            </div>
            <span className="text-[11px] font-bold drop-shadow">
              {formatCompactCount(reel.likesCount || 0)}
            </span>
          </button>

          {/* Comment */}
          <button
            type="button"
            onClick={() => setShowComments(true)}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-sm flex items-center justify-center transition group-active:scale-90">
              <ChatBubbleOvalLeftIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-[11px] font-bold drop-shadow">
              {formatCompactCount(reel.comments?.length || 0)}
            </span>
          </button>

          {/* Save */}
          <button
            type="button"
            onClick={triggerSave}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-sm flex items-center justify-center transition group-active:scale-90">
              {reel.isSaved ? (
                <BookmarkSolidIcon className="w-6 h-6 text-amber-400" />
              ) : (
                <BookmarkIcon className="w-6 h-6 text-white" />
              )}
            </div>
            <span className="text-[11px] font-bold drop-shadow">
              {formatCompactCount(reel.saves_count || 0)}
            </span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={handleShare}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-sm flex items-center justify-center transition group-active:scale-90">
              <ShareIcon className="w-5 h-5 text-white" />
            </div>
            <span className="text-[11px] font-bold drop-shadow">Share</span>
          </button>

          {/* Owner Edit / Delete */}
          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 flex items-center justify-center transition"
                title="Edit caption"
              >
                <PencilSquareIcon className="w-4 h-4 text-white" />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="w-9 h-9 rounded-full bg-rose-500/80 hover:bg-rose-600 flex items-center justify-center transition"
                title="Delete Reel"
              >
                <TrashIcon className="w-4 h-4 text-white" />
              </button>
            </>
          )}
        </div>

        {/* Bottom Progress Bar */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20 z-20">
          <div
            className="h-full bg-[#0866FF] transition-all duration-100"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>

        {/* Slide-up Comments Drawer */}
        {showComments && (
          <ReelCommentsDrawer
            reel={reel}
            onClose={() => setShowComments(false)}
            onAddComment={onAddComment}
          />
        )}
      </div>
    </div>
  );
}

export default function ReelsFeed({
  reels = [],
  setReels,
  currentUser,
  onViewProfile,
  demoMode = true,
}) {
  const [activeCategory, setActiveCategory] = useState("For You");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeReelId, setActiveReelId] = useState(null);
  const [globalMuted, setGlobalMuted] = useState(false);

  const scrollerRef = useRef(null);
  const slideRefs = useRef({});

  const registerSlideRef = useCallback((id, el) => {
    if (el) {
      slideRefs.current[id] = el;
    } else {
      delete slideRefs.current[id];
    }
  }, []);

  const filteredReels = useMemo(() => {
    const list = [...reels];
    if (activeCategory === "Following") {
      return list.filter((r) => r.isFollowingCreator);
    }
    if (activeCategory === "Trending") {
      return list.sort(
        (a, b) =>
          (b.likesCount || 0) +
          (b.comments?.length || 0) -
          ((a.likesCount || 0) + (a.comments?.length || 0))
      );
    }
    if (activeCategory === "Popular") {
      return list.sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
    }
    if (activeCategory === "Recently Uploaded") {
      return list.sort(
        (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
      );
    }
    return list;
  }, [reels, activeCategory]);

  // Ensure activeReelId points to a valid reel in filteredReels
  useEffect(() => {
    if (filteredReels.length === 0) {
      setActiveReelId(null);
      return;
    }
    if (!filteredReels.some((r) => r.id === activeReelId)) {
      setActiveReelId(filteredReels[0].id);
      if (scrollerRef.current) {
        scrollerRef.current.scrollTo({ top: 0, behavior: "auto" });
      }
    }
  }, [filteredReels, activeReelId]);

  // IntersectionObserver to detect which single reel is visible & auto-play it
  useEffect(() => {
    const container = scrollerRef.current;
    if (!container || filteredReels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const id = entry.target.getAttribute("data-reel-id");
            if (id) setActiveReelId(id);
          }
        }
      },
      {
        root: container,
        threshold: [0.6, 0.85],
      }
    );

    for (const r of filteredReels) {
      const el = slideRefs.current[r.id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [filteredReels]);

  const activeIndex = filteredReels.findIndex((r) => r.id === activeReelId);

  const scrollToIndex = useCallback(
    (idx) => {
      if (idx < 0 || idx >= filteredReels.length) return;
      const target = filteredReels[idx];
      const el = slideRefs.current[target.id];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [filteredReels]
  );

  // Keyboard ArrowUp / ArrowDown navigation
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, scrollToIndex]);

  const handleReelUpdated = useCallback(
    (reelId, patch) => {
      setReels((prev) =>
        prev.map((r) => (r.id === reelId ? { ...r, ...patch } : r))
      );
    },
    [setReels]
  );

  const handleReelDeleted = useCallback(
    (reelId) => {
      setReels((prev) => prev.filter((r) => r.id !== reelId));
    },
    [setReels]
  );

  const handleFollowToggled = useCallback(
    (creatorId, isFollowing) => {
      setReels((prev) =>
        prev.map((r) =>
          r.user_id === creatorId ? { ...r, isFollowingCreator: isFollowing } : r
        )
      );
    },
    [setReels]
  );

  const handleAddComment = useCallback(
    async (reelId, content, parentId = null) => {
      const targetReel = reels.find((r) => r.id === reelId);
      const newComment = {
        id: `c-${Date.now()}`,
        user_id: currentUser?.user_id || currentUser?.id || "demo-local-user",
        first_name: currentUser?.first_name || "You",
        last_name: currentUser?.last_name || "",
        profile_pic:
          currentUser?.profile_pic ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(
            currentUser?.first_name || "You"
          )}&background=0866FF&color=fff`,
        content,
        parent_id: parentId,
        created_at: new Date().toISOString(),
      };

      setReels((prev) =>
        prev.map((r) =>
          r.id === reelId
            ? { ...r, comments: [...(r.comments || []), newComment] }
            : r
        )
      );

      if (isSupabaseConfigured && !isDemoReelId(reelId) && targetReel) {
        const res = await addReelCommentCall(
          reelId,
          targetReel.user_id,
          content,
          parentId
        );
        if (res?.status && res.comment) {
          setReels((prev) =>
            prev.map((r) =>
              r.id === reelId
                ? {
                    ...r,
                    comments: (r.comments || []).map((c) =>
                      c.id === newComment.id ? res.comment : c
                    ),
                  }
                : r
            )
          );
        }
      }
    },
    [currentUser, reels, setReels]
  );

  const handleCreatedDemoReel = (newReel) => {
    const normalized = newReel.author
      ? newReel
      : {
          ...newReel,
          views_count: newReel.views || 0,
          likesCount: newReel.likes || 0,
          isLiked: Boolean(newReel.liked_by_me),
          isSaved: Boolean(newReel.saved_by_me),
          isFollowingCreator: Boolean(newReel.is_following),
          comments: newReel.comments_list || [],
          author: {
            user_id: newReel.user_id,
            first_name:
              newReel.first_name || currentUser?.first_name || "Creator",
            last_name: newReel.last_name || currentUser?.last_name || "",
            profile_pic:
              newReel.profile_pic || currentUser?.profile_pic || "",
          },
        };
    setReels((prev) => [normalized, ...prev]);
    setActiveCategory("Recently Uploaded");
    setActiveReelId(normalized.id);
    setTimeout(() => {
      if (scrollerRef.current) {
        scrollerRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
    }, 60);
  };

  return (
    <div className="w-full flex flex-col gap-2.5">
      {/* Compact Top Bar: Categories + Upload Reel */}
      <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#131D31] border border-[#DCE6F7] dark:border-[#24344F] rounded-2xl px-3 py-2 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((category) => {
            const active = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                  active
                    ? "bg-[#0866FF] text-white border-[#0866FF]"
                    : "bg-[#F8FAFC] dark:bg-[#17223B] text-[#334155] dark:text-[#CBD5E1] border-[#DCE6F7] dark:border-[#24344F] hover:border-[#0866FF]/50 hover:text-[#0866FF]"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {demoMode && (
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E7F3FF] dark:bg-[#1E3A5F] text-[#0866FF] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#24344F]">
              Demo
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="rounded-xl bg-[#0866FF] hover:bg-[#0756DB] text-white px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Upload Reel</span>
          </button>
        </div>
      </div>

      {/* Full-Screen Vertical Snap-Scrolling Reels Feed */}
      {filteredReels.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#131D31] border border-[#DCE6F7] dark:border-[#24344F] p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#E7F3FF] dark:bg-[#1E3A5F] text-[#0866FF] dark:text-[#60A5FA] flex items-center justify-center mx-auto mb-3">
            <FilmIcon className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            {activeCategory === "Following"
              ? "No Reels from creators you follow yet"
              : "No Reels found"}
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] mt-1 mb-4">
            {activeCategory === "Following"
              ? "Switch to For You or Follow creators to see their Reels here."
              : "Upload a video to preview it in Reels!"}
          </p>
          {activeCategory === "Following" ? (
            <button
              type="button"
              onClick={() => setActiveCategory("For You")}
              className="rounded-xl bg-[#0866FF] hover:bg-[#0756DB] text-white px-4 py-2 text-xs sm:text-sm font-semibold transition"
            >
              Browse For You
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="rounded-xl bg-[#0866FF] hover:bg-[#0756DB] text-white px-4 py-2 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition"
            >
              <PlusIcon className="w-4 h-4" />
              Upload Reel
            </button>
          )}
        </div>
      ) : (
        <div className="relative w-full h-[calc(100dvh-145px)] sm:h-[calc(100dvh-132px)] min-h-[520px] flex items-center justify-center">
          <div
            ref={scrollerRef}
            className="w-full h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar scroll-smooth"
          >
            {filteredReels.map((reel) => (
              <ReelSlide
                key={reel.id}
                reel={reel}
                isActive={activeReelId === reel.id}
                globalMuted={globalMuted}
                onToggleGlobalMute={setGlobalMuted}
                currentUser={currentUser}
                onReelUpdated={handleReelUpdated}
                onReelDeleted={handleReelDeleted}
                onFollowToggled={handleFollowToggled}
                onAddComment={handleAddComment}
                onViewProfile={onViewProfile}
                registerSlideRef={registerSlideRef}
              />
            ))}
          </div>

          {/* Desktop Quick Up/Down Navigation Controls */}
          <div className="hidden md:flex flex-col items-center gap-2.5 absolute right-4 lg:right-8 top-1/2 -translate-y-1/2 z-20">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => scrollToIndex(activeIndex - 1)}
              className="w-11 h-11 rounded-full bg-white dark:bg-[#131D31] border border-[#DCE6F7] dark:border-[#24344F] text-[#0F172A] dark:text-[#F8FAFC] shadow-lg flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A2742] disabled:opacity-35 disabled:cursor-not-allowed transition"
              title="Previous Reel (Scroll Down / Up Arrow)"
              aria-label="Previous Reel"
            >
              <ChevronUpIcon className="w-5 h-5" />
            </button>
            <span className="text-[11px] font-bold text-[#475569] dark:text-[#94A3B8]">
              {activeIndex >= 0 ? activeIndex + 1 : 1}/{filteredReels.length}
            </span>
            <button
              type="button"
              disabled={activeIndex >= filteredReels.length - 1}
              onClick={() => scrollToIndex(activeIndex + 1)}
              className="w-11 h-11 rounded-full bg-white dark:bg-[#131D31] border border-[#DCE6F7] dark:border-[#24344F] text-[#0F172A] dark:text-[#F8FAFC] shadow-lg flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-[#1A2742] disabled:opacity-35 disabled:cursor-not-allowed transition"
              title="Next Reel (Scroll Up / Down Arrow)"
              aria-label="Next Reel"
            >
              <ChevronDownIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Upload Reel Modal */}
      <CreateReelModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={handleCreatedDemoReel}
        currentUser={currentUser}
        demoMode={demoMode}
      />
    </div>
  );
}
