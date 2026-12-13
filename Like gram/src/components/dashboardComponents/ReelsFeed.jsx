import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  HeartIcon,
  ChatBubbleOvalLeftIcon,
  BookmarkIcon,
  ShareIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  PlayIcon,
  PauseIcon,
  PlusIcon,
  EyeIcon,
  TrashIcon,
  PencilSquareIcon,
  PaperAirplaneIcon,
  XMarkIcon,
  CheckIcon,
  FilmIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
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

function ReelThumbnailCard({ reel, onOpen }) {
  const videoRef = useRef(null);
  const [hovering, setHovering] = useState(false);

  const author = reel.author || {};
  const authorName =
    `${author.first_name || ""} ${author.last_name || ""}`.trim() || "LikeGram Creator";
  const authorAvatar =
    author.profile_pic ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=0866FF&color=fff&bold=true`;

  const handleMouseEnter = () => {
    setHovering(true);
    const vid = videoRef.current;
    if (vid) {
      vid.play().catch(() => {});
    }
  };

  const handleMouseLeave = () => {
    setHovering(false);
    const vid = videoRef.current;
    if (vid) {
      vid.pause();
      vid.currentTime = 0;
    }
  };

  return (
    <div
      onClick={() => onOpen(reel.id)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="group cursor-pointer rounded-2xl bg-white dark:bg-[#0F162B] border border-[#DCE6F7] dark:border-white/10 overflow-hidden transition-colors hover:border-[#0866FF]/50"
    >
      {/* 9:16 Portrait Thumbnail */}
      <div className="relative aspect-[9/16] w-full bg-[#0F172A] overflow-hidden">
        {reel.thumbnail_url && !hovering ? (
          <img
            src={reel.thumbnail_url}
            alt={reel.caption || "Reel thumbnail"}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <video
            ref={videoRef}
            src={reel.video_url}
            poster={reel.thumbnail_url || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}

        {/* Top-Right Play Badge */}
        <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#0866FF]">
          <PlaySolidIcon className="w-4 h-4 ml-0.5" />
        </div>

        {/* Bottom-Left Views Pill */}
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-[11px] font-semibold text-white">
          <EyeIcon className="w-3.5 h-3.5 text-white" />
          <span>{(reel.views_count || 0).toLocaleString()}</span>
        </div>

        {/* Bottom-Right Likes Pill */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-2 py-1 rounded-full bg-black/60 backdrop-blur-sm text-[11px] font-semibold text-white">
          <HeartSolidIcon className="w-3 h-3 text-rose-400" />
          <span>{reel.likesCount || 0}</span>
        </div>
      </div>

      {/* Clean White Card Footer with Creator Info */}
      <div className="p-2.5 sm:p-3 space-y-1.5">
        <p className="text-xs sm:text-[13px] font-semibold text-[#0F172A] dark:text-white line-clamp-1">
          {reel.caption || "Watch this Reel"}
        </p>
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={authorAvatar}
            alt={authorName}
            className="w-6 h-6 rounded-full object-cover shrink-0 border border-[#DCE6F7]"
          />
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-[11px] sm:text-xs font-medium text-[#475569] dark:text-slate-300 truncate">
              {authorName}
            </span>
            {author.verified && (
              <CheckBadgeIcon className="w-3.5 h-3.5 text-[#0866FF] shrink-0" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReelPlayerModal({
  reel,
  currentUser,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onReelUpdated,
  onReelDeleted,
  onFollowToggled,
  onAddComment,
  onViewProfile,
}) {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(reel.caption || "");
  const [editHashtags, setEditHashtags] = useState(reel.hashtags || "");
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [shareToast, setShareToast] = useState(false);

  const currentUserId = currentUser?.id || currentUser?.user_id;
  const isOwner = currentUserId === reel.user_id || currentUser?.role === "admin";
  const author = reel.author || {};
  const authorName =
    `${author.first_name || ""} ${author.last_name || ""}`.trim() || "LikeGram Creator";
  const authorHandle =
    author.username || `@${authorName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}`;
  const authorAvatar =
    author.profile_pic ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=0866FF&color=fff&bold=true`;

  useEffect(() => {
    setEditCaption(reel.caption || "");
    setEditHashtags(reel.hashtags || "");
    setEditing(false);
    setReplyTo(null);
    onReelUpdated(reel.id, { views_count: (reel.views_count || 0) + 1 });
    if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
      recordReelViewCall(reel.id);
    }
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [reel.id]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && hasNext) onNext();
      if (e.key === "ArrowLeft" && hasPrev) onPrev();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [hasNext, hasPrev, onNext, onPrev, onClose]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/dashboard?reel=${reel.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${authorName} on LikeGram Reels`,
          text: reel.caption || "Watch this Reel on LikeGram!",
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareToast(true);
        setTimeout(() => setShareToast(false), 2000);
      }
    } catch {
      // Cancelled
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const nextCaption = editCaption.trim();
    const nextHashtags = editHashtags.trim();
    onReelUpdated(reel.id, {
      caption: nextCaption,
      hashtags: nextHashtags,
    });
    setEditing(false);
    if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
      await updateReelCaptionCall(reel.id, nextCaption, nextHashtags);
    }
  };

  const handleSendComment = (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(reel.id, commentText.trim(), replyTo?.id || null);
    setCommentText("");
    setReplyTo(null);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0F172A]/80 backdrop-blur-sm p-2 sm:p-5">
      {/* Previous Button */}
      {hasPrev && (
        <button
          type="button"
          onClick={onPrev}
          className="hidden md:flex fixed left-4 lg:left-8 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white text-[#0F172A] hover:bg-[#0866FF] hover:text-white border border-[#DCE6F7] items-center justify-center transition z-[105]"
          title="Previous Reel"
        >
          <ChevronLeftIcon className="w-5 h-5" />
        </button>
      )}

      {/* Next Button */}
      {hasNext && (
        <button
          type="button"
          onClick={onNext}
          className="hidden md:flex fixed right-4 lg:right-8 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white text-[#0F172A] hover:bg-[#0866FF] hover:text-white border border-[#DCE6F7] items-center justify-center transition z-[105]"
          title="Next Reel"
        >
          <ChevronRightIcon className="w-5 h-5" />
        </button>
      )}

      {/* Modal Container */}
      <div className="relative w-full max-w-4xl h-[92dvh] sm:h-[85vh] max-h-[760px] rounded-2xl bg-white dark:bg-[#0F162B] border border-[#DCE6F7] dark:border-white/10 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-[#F1F5F9] dark:bg-white/10 text-[#0F172A] dark:text-white hover:bg-[#E2E8F0] flex items-center justify-center transition"
          title="Close player"
        >
          <XMarkIcon className="w-5 h-5" />
        </button>

        {/* Left: Video Player */}
        <div className="relative md:col-span-6 bg-[#0F172A] flex items-center justify-center h-[46dvh] md:h-full overflow-hidden">
          <video
            ref={videoRef}
            src={reel.video_url}
            poster={reel.thumbnail_url || undefined}
            autoPlay
            loop
            playsInline
            muted={isMuted}
            onClick={togglePlay}
            className="w-full h-full object-contain cursor-pointer"
          />

          {/* Top Controls on Video */}
          <div className="absolute top-3 left-3 flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 text-xs font-semibold text-white">
              <EyeIcon className="w-3.5 h-3.5" />
              <span>{(reel.views_count || 0).toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={togglePlay}
              className="p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition"
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition"
              title={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? (
                <SpeakerXMarkIcon className="w-4 h-4" />
              ) : (
                <SpeakerWaveIcon className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Mobile Prev / Next */}
          <div className="md:hidden absolute bottom-3 right-3 flex items-center gap-2">
            {hasPrev && (
              <button
                type="button"
                onClick={onPrev}
                className="p-2 rounded-full bg-black/65 text-white"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
            )}
            {hasNext && (
              <button
                type="button"
                onClick={onNext}
                className="p-2 rounded-full bg-black/65 text-white"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            )}
          </div>

          {shareToast && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[#0866FF] text-white text-xs font-semibold">
              Reel link copied!
            </div>
          )}
        </div>

        {/* Right: Creator, Caption, Actions & Comments */}
        <div className="md:col-span-6 flex flex-col h-[46dvh] md:h-full bg-white dark:bg-[#0F162B] border-t md:border-t-0 md:border-l border-[#DCE6F7] dark:border-white/10">
          {/* Creator Header */}
          <div className="p-4 pr-14 border-b border-[#E2E8F0] dark:border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                onViewProfile &&
                !reel.user_id?.startsWith("demo-creator") &&
                onViewProfile(reel.user_id)
              }
              className="flex items-center gap-2.5 text-left min-w-0"
            >
              <img
                src={authorAvatar}
                alt={authorName}
                className="w-10 h-10 rounded-full object-cover border border-[#DCE6F7] shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                    {authorName}
                  </span>
                  {author.verified && (
                    <CheckBadgeIcon className="w-4 h-4 text-[#0866FF] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                  {authorHandle}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {currentUserId !== reel.user_id && (
                <button
                  type="button"
                  onClick={() => {
                    onFollowToggled(reel.user_id, !reel.isFollowingCreator);
                    if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
                      toggleFollowCreatorCall(reel.user_id);
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    reel.isFollowingCreator
                      ? "bg-[#EBF3FF] text-[#0866FF] hover:bg-[#DBEAFE]"
                      : "bg-[#0866FF] text-white hover:bg-[#0756DB]"
                  }`}
                >
                  {reel.isFollowingCreator ? "Following" : "Follow"}
                </button>
              )}
              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9]"
                    title="Edit caption"
                  >
                    <PencilSquareIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm("Remove this Reel?")) {
                        if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
                          await deleteReelCall(reel.id);
                        }
                        onReelDeleted(reel.id);
                        onClose();
                      }
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                    title="Delete Reel"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Caption + Action Bar */}
          <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-white/10 space-y-3">
            {editing ? (
              <form onSubmit={handleSaveEdit} className="space-y-2">
                <input
                  type="text"
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  placeholder="Edit caption..."
                  className="glass-input w-full rounded-lg px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={editHashtags}
                  onChange={(e) => setEditHashtags(e.target.value)}
                  placeholder="#hashtags"
                  className="glass-input w-full rounded-lg px-3 py-1.5 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-2.5 py-1 rounded-lg text-xs text-[#475569] hover:bg-[#F1F5F9]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#0866FF] text-white flex items-center gap-1"
                  >
                    <CheckIcon className="w-3.5 h-3.5" />
                    Save
                  </button>
                </div>
              </form>
            ) : (
              <div>
                {reel.caption && (
                  <p className="text-sm text-[#0F172A] dark:text-slate-100 leading-snug">
                    {reel.caption}
                  </p>
                )}
                {reel.hashtags && (
                  <p className="text-xs font-semibold text-[#0866FF] mt-1">{reel.hashtags}</p>
                )}
              </div>
            )}

            {/* Like, Comment, Save, Share Actions */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  onReelUpdated(reel.id, {
                    isLiked: !reel.isLiked,
                    likesCount: reel.isLiked
                      ? Math.max(0, (reel.likesCount || 0) - 1)
                      : (reel.likesCount || 0) + 1,
                  });
                  if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
                    toggleReelLikeCall(reel.id, reel.user_id);
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  reel.isLiked
                    ? "bg-rose-50 text-rose-600 border border-rose-200"
                    : "bg-[#F8FAFC] dark:bg-white/5 text-[#334155] dark:text-slate-200 border border-[#E2E8F0] dark:border-white/10 hover:bg-[#F1F5F9]"
                }`}
              >
                {reel.isLiked ? (
                  <HeartSolidIcon className="w-4 h-4 text-rose-500" />
                ) : (
                  <HeartIcon className="w-4 h-4" />
                )}
                <span>{reel.likesCount || 0}</span>
              </button>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#F8FAFC] dark:bg-white/5 text-[#334155] dark:text-slate-200 border border-[#E2E8F0] dark:border-white/10">
                <ChatBubbleOvalLeftIcon className="w-4 h-4" />
                <span>{(reel.comments || []).length}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onReelUpdated(reel.id, { isSaved: !reel.isSaved });
                  if (isSupabaseConfigured && !isDemoReelId(reel.id)) {
                    toggleReelSaveCall(reel.id);
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  reel.isSaved
                    ? "bg-[#E7F3FF] text-[#0866FF] border border-[#BFDBFE]"
                    : "bg-[#F8FAFC] dark:bg-white/5 text-[#334155] dark:text-slate-200 border border-[#E2E8F0] dark:border-white/10 hover:bg-[#F1F5F9]"
                }`}
              >
                {reel.isSaved ? (
                  <BookmarkSolidIcon className="w-4 h-4 text-[#0866FF]" />
                ) : (
                  <BookmarkIcon className="w-4 h-4" />
                )}
                <span>{reel.isSaved ? "Saved" : "Save"}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#F8FAFC] dark:bg-white/5 text-[#334155] dark:text-slate-200 border border-[#E2E8F0] dark:border-white/10 hover:bg-[#F1F5F9] transition"
              >
                <ShareIcon className="w-4 h-4" />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Comments List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {(reel.comments || []).length === 0 ? (
              <p className="text-center text-xs text-[#64748B] dark:text-slate-400 py-8">
                No comments yet. Be the first to comment!
              </p>
            ) : (
              (reel.comments || [])
                .filter((c) => !c.parent_id)
                .map((c) => {
                  const cName = `${c.first_name || ""} ${c.last_name || ""}`.trim() || "User";
                  const cAvatar =
                    c.profile_pic ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(cName)}&background=0866FF&color=fff`;
                  const replies = (reel.comments || []).filter((r) => r.parent_id === c.id);
                  return (
                    <div key={c.id} className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <img
                          src={cAvatar}
                          alt={cName}
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                        <div className="flex-1 bg-[#F1F5F9] dark:bg-white/[0.06] rounded-xl px-3 py-2">
                          <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                            {cName}
                          </p>
                          <p className="text-xs text-[#1E293B] dark:text-slate-200 mt-0.5">
                            {c.content}
                          </p>
                          <button
                            type="button"
                            onClick={() => setReplyTo({ id: c.id, name: cName })}
                            className="text-[11px] font-semibold text-[#0866FF] hover:underline mt-1"
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                      {replies.map((rep) => {
                        const rName =
                          `${rep.first_name || ""} ${rep.last_name || ""}`.trim() || "User";
                        const rAvatar =
                          rep.profile_pic ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(rName)}&background=0866FF&color=fff`;
                        return (
                          <div key={rep.id} className="flex items-start gap-2 ml-8">
                            <img
                              src={rAvatar}
                              alt={rName}
                              className="w-6 h-6 rounded-full object-cover shrink-0"
                            />
                            <div className="flex-1 bg-[#F8FAFC] dark:bg-white/[0.04] border border-[#E2E8F0] dark:border-white/10 rounded-xl px-3 py-1.5">
                              <p className="text-[11px] font-bold text-[#0F172A] dark:text-white">
                                {rName}
                              </p>
                              <p className="text-xs text-[#1E293B] dark:text-slate-200 mt-0.5">
                                {rep.content}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })
            )}
          </div>

          {/* Comment Input */}
          <form
            onSubmit={handleSendComment}
            className="p-3 border-t border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-black/30 space-y-2"
          >
            {replyTo && (
              <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-[#E7F3FF] text-xs font-medium text-[#0866FF]">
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
                placeholder={replyTo ? `Reply to ${replyTo.name}...` : "Add a comment..."}
                className="glass-input flex-1 rounded-xl px-3.5 py-2 text-xs sm:text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="bg-[#0866FF] hover:bg-[#0756DB] text-white p-2.5 rounded-xl disabled:opacity-40 transition"
              >
                <PaperAirplaneIcon className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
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
  const [selectedReelId, setSelectedReelId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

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

  const selectedIndex = filteredReels.findIndex((r) => r.id === selectedReelId);
  const selectedReel = selectedIndex >= 0 ? filteredReels[selectedIndex] : null;

  const handleReelUpdated = useCallback(
    (reelId, patch) => {
      setReels((prev) => prev.map((r) => (r.id === reelId ? { ...r, ...patch } : r)));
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
          r.id === reelId ? { ...r, comments: [...(r.comments || []), newComment] } : r
        )
      );

      if (isSupabaseConfigured && !isDemoReelId(reelId) && targetReel) {
        const res = await addReelCommentCall(reelId, targetReel.user_id, content, parentId);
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
            first_name: newReel.first_name || currentUser?.first_name || "Creator",
            last_name: newReel.last_name || currentUser?.last_name || "",
            profile_pic: newReel.profile_pic || currentUser?.profile_pic || "",
          },
        };
    setReels((prev) => [normalized, ...prev]);
    setActiveCategory("Recently Uploaded");
    setSelectedReelId(normalized.id);
  };

  return (
    <div className="w-full space-y-4">
      {/* 1. Minimal Modern Header Section */}
      <div className="rounded-2xl bg-white dark:bg-[#0F162B] border border-[#DCE6F7] dark:border-white/10 px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0F172A] dark:text-white tracking-tight">
              Reels Explore
            </h1>
            {demoMode && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E7F3FF] text-[#0866FF] border border-[#BFDBFE]">
                Demo
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 mt-0.5">
            Discover trending videos and creators
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="rounded-xl bg-[#0866FF] hover:bg-[#0756DB] text-white px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition"
        >
          <PlusIcon className="w-4 h-4" />
          Upload Reel
        </button>
      </div>

      {/* 2. Horizontal Category Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((category) => {
          const active = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold border transition ${
                active
                  ? "bg-[#0866FF] text-white border-[#0866FF]"
                  : "bg-white dark:bg-[#0F162B] text-[#334155] dark:text-slate-300 border-[#DCE6F7] dark:border-white/10 hover:border-[#0866FF]/50 hover:text-[#0866FF]"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* 3. Responsive Video Discovery Grid */}
      {filteredReels.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#0F162B] border border-[#DCE6F7] dark:border-white/10 p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#E7F3FF] text-[#0866FF] flex items-center justify-center mx-auto mb-3">
            <FilmIcon className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
            {activeCategory === "Following"
              ? "No Reels from creators you follow yet"
              : "No Reels found"}
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 mt-1 mb-4">
            {activeCategory === "Following"
              ? "Switch to For You or Follow creators to see their Reels here."
              : "Upload a video to preview it in Reels Explore!"}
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredReels.map((reel) => (
            <ReelThumbnailCard
              key={reel.id}
              reel={reel}
              onOpen={(id) => setSelectedReelId(id)}
            />
          ))}
        </div>
      )}

      {/* 4. Modal Video Player */}
      {selectedReel && (
        <ReelPlayerModal
          reel={selectedReel}
          currentUser={currentUser}
          hasPrev={selectedIndex > 0}
          hasNext={selectedIndex < filteredReels.length - 1}
          onPrev={() => setSelectedReelId(filteredReels[selectedIndex - 1].id)}
          onNext={() => setSelectedReelId(filteredReels[selectedIndex + 1].id)}
          onClose={() => setSelectedReelId(null)}
          onReelUpdated={handleReelUpdated}
          onReelDeleted={handleReelDeleted}
          onFollowToggled={handleFollowToggled}
          onAddComment={handleAddComment}
          onViewProfile={onViewProfile}
        />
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
