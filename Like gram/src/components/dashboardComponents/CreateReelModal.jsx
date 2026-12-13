import React, { useState, useRef, useEffect } from "react";
import {
  XMarkIcon,
  VideoCameraIcon,
  PhotoIcon,
  HashtagIcon,
  SparklesIcon,
  CloudArrowUpIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { uploadReelMediaCall, createReelCall } from "../../api/reelsHandler";
import { isSupabaseConfigured } from "../../lib/supabase";

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

export default function CreateReelModal({
  isOpen,
  onClose,
  onCreated,
  currentUser,
  demoMode = true,
}) {
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState("");
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const videoInputRef = useRef(null);
  const thumbInputRef = useRef(null);

  useEffect(() => {
    return () => {
      // Only revoke previews if the modal is unmounted without publishing;
      // published demo URLs are managed in ReelsFeed state for the active session.
    };
  }, []);

  if (!isOpen) return null;

  const resetForm = (revokeUrls = true) => {
    if (revokeUrls) {
      if (videoPreview) URL.revokeObjectURL(videoPreview);
      if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    }
    setVideoFile(null);
    setVideoPreview("");
    setThumbFile(null);
    setThumbPreview("");
    setCaption("");
    setHashtags("");
    setError("");
    setUploading(false);
  };

  const handleClose = () => {
    if (uploading) return;
    resetForm(true);
    onClose();
  };

  const handleVideoChange = (e) => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase();
    const validExt = ["mp4", "webm", "mov"].includes(ext);
    if (!ALLOWED_VIDEO_TYPES.includes(file.type) && !validExt) {
      setError("Please select a valid video file (MP4, WebM, or MOV).");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError("Video file must be 50 MB or smaller.");
      return;
    }

    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
  };

  const handleThumbChange = (e) => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Thumbnail must be an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Thumbnail image must be 5 MB or smaller.");
      return;
    }
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbFile(file);
    setThumbPreview(URL.createObjectURL(file));
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!videoFile) {
      setError("Please select a video to preview and publish.");
      return;
    }

    setError("");
    setUploading(true);

    if (isSupabaseConfigured) {
      try {
        const mediaRes = await uploadReelMediaCall(videoFile, thumbFile);
        if (!mediaRes?.status) {
          setError(mediaRes?.message || "Video upload failed.");
          setUploading(false);
          return;
        }
        const createRes = await createReelCall({
          video_url: mediaRes.video_url,
          thumbnail_url: mediaRes.thumbnail_url,
          caption: caption.trim(),
          hashtags: hashtags.trim(),
        });
        if (!createRes?.status) {
          setError(createRes?.message || "Could not publish reel to database.");
          setUploading(false);
          return;
        }
        resetForm(true);
        if (onCreated) onCreated(createRes.reel);
        onClose();
        return;
      } catch (err) {
        setError(err?.message || "Upload failed. Please try again.");
        setUploading(false);
        return;
      }
    }

    // Local-only fallback when Supabase is not configured
    if (demoMode) {
      const uid = currentUser?.user_id || currentUser?.id || "demo-local-user";
      const fullName =
        `${currentUser?.first_name || "LikeGram"} ${currentUser?.last_name || "Creator"}`.trim();
      const handle =
        "@" +
        fullName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ".")
          .replace(/^\.|\.$/g, "");

      const newDemoReel = {
        id: `demo-reel-${Date.now()}`,
        user_id: uid,
        video_url: videoPreview,
        thumbnail_url: thumbPreview || "",
        caption: caption.trim() || "New Reel preview on LikeGram!",
        hashtags: hashtags.trim() || "#likegram #reels #demo",
        views_count: 1,
        likesCount: 0,
        isLiked: false,
        isSaved: false,
        isFollowingCreator: false,
        isDemoUpload: true,
        created_at: new Date().toISOString(),
        author: {
          user_id: uid,
          first_name: currentUser?.first_name || "LikeGram",
          last_name: currentUser?.last_name || "Creator",
          username: handle,
          verified: false,
          profile_pic:
            currentUser?.profile_pic ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=0866FF&color=ffffff&bold=true`,
        },
        comments: [],
      };

      setTimeout(() => {
        resetForm(false);
        if (onCreated) onCreated(newDemoReel);
        onClose();
      }, 350);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="glass-card w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0866FF] flex items-center justify-center text-white shadow-sm">
              <VideoCameraIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-white leading-tight">
                  Upload Reel
                </h2>
                {demoMode && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E7F3FF] text-[#0866FF] dark:bg-blue-500/20 dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-500/30">
                    Demo Preview
                  </span>
                )}
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Preview your vertical video instantly before publishing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={uploading}
            className="p-2 rounded-full text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/10 transition disabled:opacity-40"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handlePublish} className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Video Picker / Preview */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                Reel Video <span className="text-rose-500">*</span>
              </label>

              {!videoPreview ? (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full aspect-[9/14] max-h-[340px] rounded-2xl border-2 border-dashed border-[#CBD5E1] dark:border-white/15 bg-[#F8FAFC] dark:bg-white/[0.03] hover:bg-[#EFF6FF] dark:hover:bg-white/[0.06] hover:border-[#0866FF] transition flex flex-col items-center justify-center gap-3 p-6 text-center group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#E7F3FF] dark:bg-blue-500/15 text-[#0866FF] dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition">
                    <CloudArrowUpIcon className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                      Select a video to preview
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                      MP4, WebM or MOV • Max 50 MB
                    </p>
                  </div>
                </button>
              ) : (
                <div className="relative w-full aspect-[9/14] max-h-[340px] rounded-2xl overflow-hidden bg-black border border-[#CBD5E1] dark:border-white/15">
                  <video
                    src={videoPreview}
                    controls
                    loop
                    playsInline
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(videoPreview);
                      setVideoFile(null);
                      setVideoPreview("");
                      if (videoInputRef.current) videoInputRef.current.value = "";
                    }}
                    disabled={uploading}
                    className="absolute top-2.5 right-2.5 p-2 rounded-full bg-black/75 text-rose-400 hover:bg-rose-600 hover:text-white transition"
                    title="Remove video"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              )}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                onChange={handleVideoChange}
                className="hidden"
              />
            </div>

            {/* Metadata + Optional Thumbnail */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  Caption
                </label>
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={500}
                  placeholder="Write a catchy caption for your reel..."
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none focus:outline-none"
                />
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 text-right mt-1">
                  {caption.length}/500
                </p>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  <HashtagIcon className="w-4 h-4 text-[#0866FF] dark:text-blue-400" />
                  Hashtags
                </label>
                <input
                  type="text"
                  value={hashtags}
                  onChange={(e) => setHashtags(e.target.value)}
                  placeholder="#likegram #trending #reels"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  <PhotoIcon className="w-4 h-4 text-[#0866FF] dark:text-blue-400" />
                  Cover Thumbnail (Optional)
                </label>
                {!thumbPreview ? (
                  <button
                    type="button"
                    onClick={() => thumbInputRef.current?.click()}
                    className="w-full py-3 px-4 rounded-xl border border-dashed border-[#CBD5E1] dark:border-white/15 bg-[#F8FAFC] dark:bg-white/[0.03] hover:bg-[#EFF6FF] dark:hover:bg-white/[0.06] text-xs font-medium text-[#334155] dark:text-slate-300 flex items-center justify-center gap-2 transition"
                  >
                    <PhotoIcon className="w-4 h-4 text-[#64748B] dark:text-slate-400" />
                    Choose cover image (JPG/PNG)
                  </button>
                ) : (
                  <div className="relative h-28 rounded-xl overflow-hidden border border-[#CBD5E1] dark:border-white/15 bg-black/50">
                    <img
                      src={thumbPreview}
                      alt="Cover preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(thumbPreview);
                        setThumbFile(null);
                        setThumbPreview("");
                        if (thumbInputRef.current) thumbInputRef.current.value = "";
                      }}
                      disabled={uploading}
                      className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-black/75 text-rose-400 hover:bg-rose-600 hover:text-white transition"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <input
                  ref={thumbInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleThumbChange}
                  className="hidden"
                />
              </div>

              {demoMode && (
                <div className="rounded-xl bg-[#E7F3FF] dark:bg-blue-500/10 border border-[#BFDBFE] dark:border-blue-500/20 px-3 py-2 text-[11px] font-medium text-[#0866FF] dark:text-blue-200">
                  Demo Mode: Your uploaded video plays immediately in the frontend feed without
                  permanent server storage.
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E8F0] dark:border-white/10">
            <button
              type="button"
              onClick={handleClose}
              disabled={uploading}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#334155] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/10 transition disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !videoFile}
              className="neon-gradient-btn px-5 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {uploading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Publishing...
                </>
              ) : (
                <>
                  <SparklesIcon className="w-4 h-4" />
                  Publish Reel
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
