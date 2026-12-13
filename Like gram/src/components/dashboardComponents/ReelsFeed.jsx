import React, { useState, useRef, useEffect, useCallback } from "react";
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
  ChevronUpIcon,
  ChevronDownIcon,
} from "@heroicons/react/24/outline";
import {
  HeartIcon as HeartSolidIcon,
  BookmarkIcon as BookmarkSolidIcon,
  CheckBadgeIcon,
} from "@heroicons/react/24/solid";
import CreateReelModal from "./CreateReelModal";

function ReelCard({
  reel,
  currentUser,
  isMuted,
  onToggleMute,
  onReelUpdated,
  onReelDeleted,
  onOpenComments,
  onViewProfile,
  onFollowToggled,
}) {
  const videoRef = useRef(null);
  const cardRef = useRef(null);
  const viewedRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [showPlayIcon, setShowPlayIcon] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(reel.caption || "");
  const [editHashtags, setEditHashtags] = useState(reel.hashtags || "");
  const [shareToast, setShareToast] = useState(false);

  const currentUserId = currentUser?.id || currentUser?.user_id;
  const isOwner = currentUserId === reel.user_id || currentUser?.role === "admin";
  const author = reel.author || {};
  const authorName =
    `${author.first_name || ""} ${author.last_name || ""}`.trim() || "LikeGram Creator";
  const authorHandle =
    author.username ||
    `@${authorName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}`;
  const authorAvatar =
    author.profile_pic ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=0866FF&color=fff&bold=true`;

  useEffect(() => {
    const el = cardRef.current;
    const vid = videoRef.current;
    if (!el || !vid) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            vid
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
            if (!viewedRef.current) {
              viewedRef.current = true;
              onReelUpdated(reel.id, { views_count: (reel.views_count || 0) + 1 });
            }
          } else {
            vid.pause();
            setIsPlaying(false);
          }
        });
      },
      { threshold: [0.25, 0.65] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reel.id]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const handleVideoTap = () => {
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
    setShowPlayIcon(true);
    setTimeout(() => setShowPlayIcon(false), 650);
  };

  const handleLike = () => {
    const prevLiked = reel.isLiked;
    const prevCount = reel.likesCount || 0;
    onReelUpdated(reel.id, {
      isLiked: !prevLiked,
      likesCount: prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1,
    });
  };

  const handleSave = () => {
    onReelUpdated(reel.id, { isSaved: !reel.isSaved });
  };

  const handleFollow = () => {
    onFollowToggled(reel.user_id, !reel.isFollowingCreator);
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
      // User cancelled share
    }
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    onReelUpdated(reel.id, {
      caption: editCaption.trim(),
      hashtags: editHashtags.trim(),
    });
    setEditing(false);
  };

  const handleDelete = () => {
    if (!window.confirm("Remove this demo Reel?")) return;
    onReelDeleted(reel.id);
  };

  return (
    <div
      ref={cardRef}
      className="snap-start shrink-0 w-full h-[calc(100dvh-10.5rem)] sm:h-[calc(100dvh-8rem)] max-h-[760px] flex items-center justify-center py-1.5"
    >
      <div className="relative w-full max-w-[430px] h-full rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl flex items-center justify-center">
        {/* Video */}
        <video
          ref={videoRef}
          src={reel.video_url}
          poster={reel.thumbnail_url || undefined}
          loop
          playsInline
          muted={isMuted}
          preload="metadata"
          onClick={handleVideoTap}
          className="w-full h-full object-cover cursor-pointer"
        />

        {/* Center Play/Pause Indicator */}
        {showPlayIcon && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white transition-transform scale-105">
              {isPlaying ? <PlayIcon className="w-8 h-8" /> : <PauseIcon className="w-8 h-8" />}
            </div>
          </div>
        )}

        {/* Top Bar inside Reel */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md text-xs font-bold text-white shadow-md border border-white/15">
            <EyeIcon className="w-3.5 h-3.5 text-blue-400" />
            <span>{(reel.views_count || 0).toLocaleString()}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditCaption(reel.caption || "");
                    setEditHashtags(reel.hashtags || "");
                    setEditing((v) => !v);
                  }}
                  className="p-2 rounded-full bg-black/75 backdrop-blur-md text-white hover:bg-blue-600 transition border border-white/15 shadow-md"
                  title="Edit caption"
                >
                  <PencilSquareIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="p-2 rounded-full bg-black/75 backdrop-blur-md text-rose-400 hover:bg-rose-600 hover:text-white transition border border-white/15 shadow-md"
                  title="Delete Reel"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleVideoTap}
              className="p-2 rounded-full bg-black/75 backdrop-blur-md text-white hover:bg-white/20 transition border border-white/15 shadow-md"
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="p-2 rounded-full bg-black/75 backdrop-blur-md text-white hover:bg-white/20 transition border border-white/15 shadow-md"
              title={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? (
                <SpeakerXMarkIcon className="w-4 h-4" />
              ) : (
                <SpeakerWaveIcon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Share Toast */}
        {shareToast && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold shadow-lg">
            Reel link copied!
          </div>
        )}

        {/* Bottom Gradient + Creator + Caption */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent pt-20 pb-4 pl-4 pr-16">
          <div className="flex items-center gap-2.5 mb-2">
            <button
              type="button"
              onClick={() => onViewProfile && !reel.user_id?.startsWith("demo-creator") && onViewProfile(reel.user_id)}
              className="flex items-center gap-2.5 text-left group"
            >
              <img
                src={authorAvatar}
                alt={authorName}
                className="w-10 h-10 rounded-full object-cover border-2 border-blue-500/80 shadow"
              />
              <div>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] group-hover:underline">
                    {authorName}
                  </span>
                  {author.verified && (
                    <CheckBadgeIcon className="w-4 h-4 text-blue-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] leading-none mt-0.5">
                  {authorHandle}
                </p>
              </div>
            </button>

            {currentUserId !== reel.user_id && (
              <button
                type="button"
                onClick={handleFollow}
                className={`ml-1 px-3 py-1 rounded-full text-xs font-semibold transition shadow ${
                  reel.isFollowingCreator
                    ? "bg-black/60 text-white border border-white/25 hover:bg-black/80"
                    : "bg-[#0866FF] text-white hover:bg-[#0756DB]"
                }`}
              >
                {reel.isFollowingCreator ? "Following" : "Follow"}
              </button>
            )}
          </div>

          {editing ? (
            <form
              onSubmit={handleSaveEdit}
              className="space-y-2 bg-black/85 p-2.5 rounded-xl border border-white/20"
            >
              <input
                type="text"
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder="Edit caption..."
                className="w-full bg-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-300 focus:outline-none"
              />
              <input
                type="text"
                value={editHashtags}
                onChange={(e) => setEditHashtags(e.target.value)}
                placeholder="#hashtags"
                className="w-full bg-white/15 rounded-lg px-2.5 py-1.5 text-xs text-blue-300 placeholder-slate-300 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-2.5 py-1 rounded-lg text-xs text-slate-200 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600 text-white flex items-center gap-1"
                >
                  <CheckIcon className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </form>
          ) : (
            <>
              {reel.caption && (
                <p className="text-sm text-white font-medium drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] leading-snug line-clamp-3">
                  {reel.caption}
                </p>
              )}
              {reel.hashtags && (
                <p className="text-xs font-semibold text-blue-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] mt-1">
                  {reel.hashtags}
                </p>
              )}
            </>
          )}
        </div>

        {/* Right Action Rail */}
        <div className="absolute right-2.5 bottom-5 flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={handleLike}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:scale-110 transition shadow-md">
              {reel.isLiked ? (
                <HeartSolidIcon className="w-6 h-6 text-rose-500" />
              ) : (
                <HeartIcon className="w-6 h-6 text-white" />
              )}
            </div>
            <span className="text-xs font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {reel.likesCount || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(reel)}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:scale-110 transition shadow-md">
              <ChatBubbleOvalLeftIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-xs font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {(reel.comments || []).length}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:scale-110 transition shadow-md">
              {reel.isSaved ? (
                <BookmarkSolidIcon className="w-6 h-6 text-blue-400" />
              ) : (
                <BookmarkIcon className="w-6 h-6 text-white" />
              )}
            </div>
            <span className="text-[11px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {reel.isSaved ? "Saved" : "Save"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/70 backdrop-blur-md border border-white/15 flex items-center justify-center group-hover:scale-110 transition shadow-md">
              <ShareIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-[11px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              Share
            </span>
          </button>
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
  const feedRef = useRef(null);
  const [isMuted, setIsMuted] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeCommentReelId, setActiveCommentReelId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState(null);

  const activeCommentReel = reels.find((r) => r.id === activeCommentReelId) || null;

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

  const handleCreatedDemoReel = (newReel) => {
    setReels((prev) => [newReel, ...prev]);
    if (feedRef.current) {
      feedRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const scrollByOneReel = (direction) => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollBy({
      top: direction * el.clientHeight * 0.9,
      behavior: "smooth",
    });
  };

  const handleSendComment = (e) => {
    e.preventDefault();
    if (!activeCommentReel || !commentText.trim()) return;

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
      content: commentText.trim(),
      parent_id: replyTo?.id || null,
      created_at: new Date().toISOString(),
    };

    setReels((prev) =>
      prev.map((r) =>
        r.id === activeCommentReel.id
          ? { ...r, comments: [...(r.comments || []), newComment] }
          : r
      )
    );
    setCommentText("");
    setReplyTo(null);
  };

  return (
    <div className="relative w-full">
      {/* Top Action Strip */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0866FF] flex items-center justify-center text-white shadow-sm">
            <FilmIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white leading-tight">
                Reels
              </h2>
              {demoMode && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E7F3FF] text-[#0866FF] dark:bg-blue-500/20 dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30">
                  Demo Prototype
                </span>
              )}
            </div>
            <p className="text-xs text-[#475569] dark:text-slate-300">
              Swipe up & down or use arrows to explore vertical videos
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="neon-gradient-btn px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white flex items-center gap-1.5"
        >
          <PlusIcon className="w-4 h-4" />
          Upload Reel
        </button>
      </div>

      {/* Empty State */}
      {reels.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#E7F3FF] dark:bg-blue-500/15 text-[#0866FF] dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
            <FilmIcon className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">No Reels Yet</h3>
          <p className="text-sm text-[#475569] dark:text-slate-300 mt-1 mb-5">
            Upload a video to preview it in LikeGram Reels!
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="neon-gradient-btn px-5 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2"
          >
            <PlusIcon className="w-4 h-4" />
            Upload First Reel
          </button>
        </div>
      ) : (
        <div className="relative">
          {/* Vertical Snap Feed */}
          <div
            ref={feedRef}
            className="snap-y snap-mandatory overflow-y-auto h-[calc(100dvh-10.5rem)] sm:h-[calc(100dvh-8rem)] max-h-[770px] no-scrollbar space-y-2"
          >
            {reels.map((reel) => (
              <ReelCard
                key={reel.id}
                reel={reel}
                currentUser={currentUser}
                isMuted={isMuted}
                onToggleMute={() => setIsMuted((m) => !m)}
                onReelUpdated={handleReelUpdated}
                onReelDeleted={handleReelDeleted}
                onOpenComments={(r) => {
                  setActiveCommentReelId(r.id);
                  setReplyTo(null);
                }}
                onViewProfile={onViewProfile}
                onFollowToggled={handleFollowToggled}
              />
            ))}
          </div>

          {/* Desktop Swipe Up / Down Controls */}
          <div className="hidden md:flex flex-col gap-2 absolute right-3 top-1/2 -translate-y-1/2 z-10">
            <button
              type="button"
              onClick={() => scrollByOneReel(-1)}
              className="w-10 h-10 rounded-full bg-white dark:bg-[#141D38] border border-[#CBD5E1] dark:border-white/15 text-[#0F172A] dark:text-white hover:bg-[#0866FF] hover:text-white transition flex items-center justify-center shadow-lg"
              title="Previous Reel"
            >
              <ChevronUpIcon className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByOneReel(1)}
              className="w-10 h-10 rounded-full bg-white dark:bg-[#141D38] border border-[#CBD5E1] dark:border-white/15 text-[#0F172A] dark:text-white hover:bg-[#0866FF] hover:text-white transition flex items-center justify-center shadow-lg"
              title="Next Reel"
            >
              <ChevronDownIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Comments Drawer Modal */}
      {activeCommentReel && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="glass-card w-full sm:max-w-md h-[75vh] sm:h-[540px] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E2E8F0] dark:border-white/10">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                Comments ({(activeCommentReel.comments || []).length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setActiveCommentReelId(null);
                  setReplyTo(null);
                }}
                className="p-1.5 rounded-full text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/10"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(activeCommentReel.comments || []).length === 0 ? (
                <p className="text-center text-sm text-[#475569] dark:text-slate-400 py-10">
                  No comments yet. Start the conversation!
                </p>
              ) : (
                (activeCommentReel.comments || [])
                  .filter((c) => !c.parent_id)
                  .map((c) => {
                    const cName =
                      `${c.first_name || ""} ${c.last_name || ""}`.trim() || "User";
                    const cAvatar =
                      c.profile_pic ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(cName)}&background=0866FF&color=fff`;
                    const replies = (activeCommentReel.comments || []).filter(
                      (r) => r.parent_id === c.id
                    );
                    return (
                      <div key={c.id} className="space-y-2">
                        <div className="flex items-start gap-2.5">
                          <img
                            src={cAvatar}
                            alt={cName}
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="flex-1 bg-[#F1F5F9] dark:bg-white/[0.06] rounded-xl px-3 py-2">
                            <p className="text-xs font-bold text-[#0F172A] dark:text-white">{cName}</p>
                            <p className="text-sm text-[#1E293B] dark:text-slate-200 mt-0.5">{c.content}</p>
                            <button
                              type="button"
                              onClick={() => setReplyTo({ id: c.id, name: cName })}
                              className="text-[11px] font-semibold text-[#0866FF] dark:text-blue-400 hover:underline mt-1"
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
                            <div key={rep.id} className="flex items-start gap-2 ml-9">
                              <img
                                src={rAvatar}
                                alt={rName}
                                className="w-6 h-6 rounded-full object-cover shrink-0"
                              />
                              <div className="flex-1 bg-[#F8FAFC] dark:bg-white/[0.04] rounded-xl px-3 py-1.5 border border-[#E2E8F0] dark:border-transparent">
                                <p className="text-[11px] font-bold text-[#0F172A] dark:text-white">{rName}</p>
                                <p className="text-xs text-[#1E293B] dark:text-slate-200 mt-0.5">{rep.content}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
              )}
            </div>

            <form
              onSubmit={handleSendComment}
              className="p-3 border-t border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-black/40 space-y-2"
            >
              {replyTo && (
                <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-[#E7F3FF] dark:bg-blue-500/15 text-xs font-medium text-[#0866FF] dark:text-blue-300">
                  <span>Replying to {replyTo.name}</span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white"
                  >
                    <XMarkIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={replyTo ? `Reply to ${replyTo.name}...` : "Add a demo comment..."}
                  className="glass-input flex-1 rounded-xl px-3.5 py-2 text-sm focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="neon-gradient-btn p-2.5 rounded-xl text-white disabled:opacity-40"
                >
                  <PaperAirplaneIcon className="w-4 h-4" />
                </button>
              </div>
            </form>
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
