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
} from "@heroicons/react/24/outline";
import {
  HeartIcon as HeartSolidIcon,
  BookmarkIcon as BookmarkSolidIcon,
} from "@heroicons/react/24/solid";
import {
  toggleReelLikeCall,
  toggleReelSaveCall,
  addReelCommentCall,
  recordReelViewCall,
  toggleFollowCreatorCall,
  updateReelCaptionCall,
  deleteReelCall,
} from "../../api/reelsHandler";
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
  const [savingEdit, setSavingEdit] = useState(false);
  const [shareToast, setShareToast] = useState(false);

  const currentUserId = currentUser?.id || currentUser?.user_id;
  const isOwner = currentUserId === reel.user_id || currentUser?.role === "admin";
  const author = reel.author || {};
  const authorName =
    `${author.first_name || ""} ${author.last_name || ""}`.trim() || "LikeGram User";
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
              recordReelViewCall(reel.id);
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

  const handleLike = async () => {
    const prevLiked = reel.isLiked;
    const prevCount = reel.likesCount || 0;
    onReelUpdated(reel.id, {
      isLiked: !prevLiked,
      likesCount: prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1,
    });
    const res = await toggleReelLikeCall(reel.id, reel.user_id);
    if (res.status !== "success") {
      onReelUpdated(reel.id, { isLiked: prevLiked, likesCount: prevCount });
    }
  };

  const handleSave = async () => {
    const prevSaved = reel.isSaved;
    onReelUpdated(reel.id, { isSaved: !prevSaved });
    const res = await toggleReelSaveCall(reel.id);
    if (res.status !== "success") {
      onReelUpdated(reel.id, { isSaved: prevSaved });
    }
  };

  const handleFollow = async () => {
    const prevFollowing = reel.isFollowingCreator;
    onFollowToggled(reel.user_id, !prevFollowing);
    const res = await toggleFollowCreatorCall(reel.user_id);
    if (res.status !== "success") {
      onFollowToggled(reel.user_id, prevFollowing);
    }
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

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    const res = await updateReelCaptionCall(reel.id, editCaption, editHashtags);
    setSavingEdit(false);
    if (res.status === "success") {
      onReelUpdated(reel.id, { caption: editCaption.trim(), hashtags: editHashtags.trim() });
      setEditing(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this Reel permanently?")) return;
    const res = await deleteReelCall(reel.id);
    if (res.status === "success") {
      onReelDeleted(reel.id);
    }
  };

  return (
    <div
      ref={cardRef}
      className="snap-start shrink-0 w-full h-[calc(100dvh-9.5rem)] sm:h-[calc(100dvh-7rem)] max-h-[780px] flex items-center justify-center py-2"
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

        {/* Center Play/Pause Flash */}
        {showPlayIcon && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white animate-ping-once">
              {isPlaying ? <PlayIcon className="w-8 h-8" /> : <PauseIcon className="w-8 h-8" />}
            </div>
          </div>
        )}

        {/* Top Bar inside Reel */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-xs font-semibold text-white">
            <EyeIcon className="w-3.5 h-3.5 text-blue-400" />
            <span>{reel.views_count || 0}</span>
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
                  className="p-2 rounded-full bg-black/55 backdrop-blur-md text-white hover:bg-blue-600 transition"
                  title="Edit caption"
                >
                  <PencilSquareIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="p-2 rounded-full bg-black/55 backdrop-blur-md text-rose-400 hover:bg-rose-600 hover:text-white transition"
                  title="Delete Reel"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              className="p-2 rounded-full bg-black/55 backdrop-blur-md text-white hover:bg-white/20 transition"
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
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-16 pb-4 pl-4 pr-16">
          <div className="flex items-center gap-2.5 mb-2">
            <button
              type="button"
              onClick={() => onViewProfile && onViewProfile(reel.user_id)}
              className="flex items-center gap-2.5 text-left group"
            >
              <img
                src={authorAvatar}
                alt={authorName}
                className="w-9 h-9 rounded-full object-cover border-2 border-blue-500/70"
              />
              <span className="text-sm font-bold text-white group-hover:underline">
                {authorName}
              </span>
            </button>

            {currentUserId && currentUserId !== reel.user_id && (
              <button
                type="button"
                onClick={handleFollow}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  reel.isFollowingCreator
                    ? "bg-white/15 text-slate-200 hover:bg-white/25"
                    : "bg-[#0866FF] text-white hover:bg-blue-600"
                }`}
              >
                {reel.isFollowingCreator ? "Following" : "Follow"}
              </button>
            )}
          </div>

          {editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-2 bg-black/75 p-2.5 rounded-xl border border-white/15">
              <input
                type="text"
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder="Edit caption..."
                className="w-full bg-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
              />
              <input
                type="text"
                value={editHashtags}
                onChange={(e) => setEditHashtags(e.target.value)}
                placeholder="#hashtags"
                className="w-full bg-white/10 rounded-lg px-2.5 py-1.5 text-xs text-blue-300 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-2.5 py-1 rounded-lg text-xs text-slate-300 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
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
                <p className="text-sm text-slate-100 leading-snug line-clamp-3">{reel.caption}</p>
              )}
              {reel.hashtags && (
                <p className="text-xs font-medium text-blue-400 mt-1">{reel.hashtags}</p>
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
            <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition">
              {reel.isLiked ? (
                <HeartSolidIcon className="w-6 h-6 text-rose-500" />
              ) : (
                <HeartIcon className="w-6 h-6 text-white" />
              )}
            </div>
            <span className="text-xs font-semibold text-white drop-shadow">
              {reel.likesCount || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(reel)}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition">
              <ChatBubbleOvalLeftIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-xs font-semibold text-white drop-shadow">
              {(reel.comments || []).length}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition">
              {reel.isSaved ? (
                <BookmarkSolidIcon className="w-6 h-6 text-blue-400" />
              ) : (
                <BookmarkIcon className="w-6 h-6 text-white" />
              )}
            </div>
            <span className="text-[11px] font-semibold text-white drop-shadow">
              {reel.isSaved ? "Saved" : "Save"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition">
              <ShareIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-[11px] font-semibold text-white drop-shadow">Share</span>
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
  onLoadMore,
  hasMore = false,
  loadingMore = false,
  onViewProfile,
  onRefreshReels,
}) {
  const [isMuted, setIsMuted] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeCommentReelId, setActiveCommentReelId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [postingComment, setPostingComment] = useState(false);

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

  const handleSendComment = async (e) => {
    e.preventDefault();
    if (!activeCommentReel || !commentText.trim() || postingComment) return;
    setPostingComment(true);
    const res = await addReelCommentCall(
      activeCommentReel.id,
      activeCommentReel.user_id,
      commentText.trim(),
      replyTo?.id || null
    );
    setPostingComment(false);
    if (res.status === "success" && res.comment) {
      setReels((prev) =>
        prev.map((r) =>
          r.id === activeCommentReel.id
            ? { ...r, comments: [...(r.comments || []), res.comment] }
            : r
        )
      );
      setCommentText("");
      setReplyTo(null);
    }
  };

  return (
    <div className="relative w-full">
      {/* Top Action Strip */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center text-white">
            <FilmIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white leading-tight">Reels</h2>
            <p className="text-xs text-slate-400">Swipe up & down to explore short videos</p>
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
        <div className="glass-card rounded-2xl p-10 text-center border border-white/10">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center mx-auto mb-4">
            <FilmIcon className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">No Reels Yet</h3>
          <p className="text-sm text-slate-400 mt-1 mb-5">
            Be the first to share a vertical video on LikeGram Reels!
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
        /* Vertical Snap Feed */
        <div className="snap-y snap-mandatory overflow-y-auto h-[calc(100dvh-9.5rem)] sm:h-[calc(100dvh-7rem)] max-h-[790px] no-scrollbar space-y-2">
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

          {hasMore && (
            <div className="snap-start py-6 flex justify-center">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white transition disabled:opacity-50"
              >
                {loadingMore ? "Loading..." : "Load More Reels"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Comments Drawer Modal */}
      {activeCommentReel && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="glass-card w-full sm:max-w-md h-[75vh] sm:h-[540px] rounded-t-2xl sm:rounded-2xl border border-white/15 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
              <h3 className="text-sm font-bold text-white">
                Comments ({(activeCommentReel.comments || []).length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setActiveCommentReelId(null);
                  setReplyTo(null);
                }}
                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(activeCommentReel.comments || []).length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-10">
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
                          <div className="flex-1 bg-white/[0.05] rounded-xl px-3 py-2">
                            <p className="text-xs font-bold text-white">{cName}</p>
                            <p className="text-sm text-slate-200 mt-0.5">{c.content}</p>
                            <button
                              type="button"
                              onClick={() => setReplyTo({ id: c.id, name: cName })}
                              className="text-[11px] font-semibold text-blue-400 hover:underline mt-1"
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
                              <div className="flex-1 bg-white/[0.04] rounded-xl px-3 py-1.5">
                                <p className="text-[11px] font-bold text-white">{rName}</p>
                                <p className="text-xs text-slate-200 mt-0.5">{rep.content}</p>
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
              className="p-3 border-t border-white/10 bg-black/40 space-y-2"
            >
              {replyTo && (
                <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-blue-500/15 text-xs text-blue-300">
                  <span>Replying to {replyTo.name}</span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-slate-300 hover:text-white"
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
                  placeholder={replyTo ? `Reply to ${replyTo.name}...` : "Add a comment..."}
                  className="glass-input flex-1 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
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
        onCreated={() => {
          if (onRefreshReels) onRefreshReels();
        }}
      />
    </div>
  );
}
