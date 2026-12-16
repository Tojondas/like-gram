import { useRef, useState } from "react";
import { postFetchCall } from "../../api/postHandler";
import { sanitizeMediaUrl } from "../../lib/security";
import { toast } from "react-toastify";
import ImageCropModal from "../common/ImageCropModal";
import {
  PhotoIcon,
  FaceSmileIcon,
  LinkIcon,
  XMarkIcon,
  PaperAirplaneIcon,
  AdjustmentsHorizontalIcon,
} from "@heroicons/react/24/outline";

const FEELINGS = ["😊 Happy", "🎉 Excited", "☕ Chill", "💻 Coding", "🙏 Grateful"];
const EMOJIS = ["😀", "😂", "😍", "🥰", "🤩", "🔥", "❤️", "👍", "🎉", "🙌", "✨", "📸", "☕", "💯", "👏", "😎"];

export default function CreatePost({ user, setPosts }) {
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [showFeelings, setShowFeelings] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cropSrc, setCropSrc] = useState("");
  const fileInputRef = useRef(null);

  const resetComposer = () => {
    setDescription("");
    setImageUrl("");
    setCropSrc("");
    setShowUrlInput(false);
    setShowFeelings(false);
    setShowEmojis(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const triggerPhotoPicker = () => {
    if (submitting) return;
    if (fileInputRef.current) fileInputRef.current.value = "";
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Please choose an image smaller than 8MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropSrc(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!description.trim() && !imageUrl.trim()) {
      toast.error("Write something or upload a photo first.");
      return;
    }

    const rawImg = imageUrl.trim();
    const safeImg = rawImg ? sanitizeMediaUrl(rawImg) : null;
    if (rawImg && !safeImg) {
      toast.error("Please enter a valid http(s) image URL.");
      return;
    }

    setSubmitting(true);
    const data = await postFetchCall("POST", {
      description: description.trim(),
      image_url: safeImg,
    });
    setSubmitting(false);

    if (data && data.status === true && data.post) {
      setPosts((prev) => [data.post, ...prev]);
      resetComposer();
      toast.success("Post published!");
    } else {
      toast.error(data?.message || "Failed to publish post");
    }
  };

  if (!user) return null;

  return (
    <form
      onSubmit={handleCreatePost}
      className="rounded-none sm:rounded-xl glass-card border-x-0 sm:border-x p-3.5 sm:p-4"
    >
      <div className="flex items-start gap-2.5">
        <img
          src={user.profile_pic}
          alt={user.first_name}
          className="h-9 w-9 rounded-full object-cover border border-[#202124]/40 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <textarea
            rows={1}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              imageUrl
                ? `Write a caption for your photo, ${user.first_name}...`
                : `What's on your mind, ${user.first_name}?`
            }
            className="w-full resize-none rounded-full glass-input px-4 py-2 text-xs sm:text-sm font-medium transition-all"
          />

          {showUrlInput && (
            <input
              type="url"
              value={imageUrl.startsWith("data:") ? "" : imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Paste an image URL (https://...)"
              className="mt-2 w-full rounded-xl border border-[#E4E6EB] dark:border-white/10 bg-[#F0F2F5] dark:bg-[#141D38] px-3.5 py-2 text-xs text-[#1C1E21] dark:text-white placeholder-[#65676B] dark:placeholder-[#94A3B8] focus:bg-white dark:focus:bg-[#141D38] focus:border-[#0866FF] focus:outline-none"
            />
          )}

          {showFeelings && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {FEELINGS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setDescription((prev) => (prev ? `${prev} — feeling ${f}` : `Feeling ${f}`));
                    setShowFeelings(false);
                  }}
                  className="rounded-full bg-[#F0F2F5] dark:bg-[#1F1F1F] px-3 py-1 text-xs font-medium text-[#111827] dark:text-white hover:bg-[#E4E6EB] dark:hover:bg-[#2A2A2A] transition"
                >
                  {f}
                </button>
              ))}
            </div>
          )}

          {showEmojis && (
            <div className="mt-2 flex flex-wrap gap-1.5 rounded-xl border border-[#E4E6EB] dark:border-[#2A2A2A] bg-[#F8FAFC] dark:bg-[#1A1A1A] p-2">
              {EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setDescription((prev) => `${prev}${em}`)}
                  className="rounded-lg p-1.5 text-base hover:bg-[#E4E6EB] dark:hover:bg-[#2A2A2A] transition"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          {imageUrl && (
            <div className="relative mt-3 overflow-hidden rounded-xl border border-[#E4E6EB] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#0B1120]">
              <img
                src={imageUrl}
                alt="Preview"
                className="max-h-80 w-full object-contain"
              />
              <button
                type="button"
                disabled={submitting}
                aria-label="Close photo preview"
                title="Remove photo"
                onClick={() => {
                  setImageUrl("");
                  setCropSrc("");
                  setShowUrlInput(false);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="absolute right-2.5 top-2.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1C1E21]/85 text-white hover:bg-[#1C1E21] disabled:opacity-50 transition"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EB] dark:border-white/10 bg-white/95 dark:bg-[#0F162B]/95 px-3 py-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={triggerPhotoPicker}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#E7F3FF] dark:bg-blue-950/60 px-3 py-1.5 text-xs font-semibold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/60 disabled:opacity-50 transition"
                >
                  <PhotoIcon className="h-4 w-4" />
                  Change Photo
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setCropSrc(imageUrl)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F0F2F5] dark:bg-neutral-800 px-3 py-1.5 text-xs font-semibold text-[#111827] dark:text-white hover:bg-[#E4E6EB] dark:hover:bg-neutral-700 disabled:opacity-50 transition"
                  >
                    <AdjustmentsHorizontalIcon className="h-3.5 w-3.5" />
                    Crop
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={resetComposer}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FEE2E2] dark:bg-red-950/50 px-3 py-1.5 text-xs font-semibold text-[#DC2626] dark:text-red-400 hover:bg-[#FECACA] dark:hover:bg-red-900/50 disabled:opacity-50 transition"
                  >
                    <XMarkIcon className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="mt-3 pt-3 border-t border-[#F0F2F5] dark:border-[#262626] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={submitting}
                onClick={triggerPhotoPicker}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#777777] dark:text-white hover:bg-[#F0F2F5] dark:hover:bg-[#1F1F1F] hover:text-[#202124] disabled:opacity-50 transition"
              >
                <PhotoIcon className="h-4 w-4 text-[#45BD62]" />
                {imageUrl ? "Change Photo" : "Photo"}
              </button>
              <button
                type="button"
                onClick={() => setShowUrlInput((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#777777] dark:text-white hover:bg-[#F0F2F5] dark:hover:bg-[#1F1F1F] hover:text-[#202124] transition"
              >
                <LinkIcon className="h-4 w-4 text-[#1877F2]" />
                Image URL
              </button>
              <button
                type="button"
                onClick={() => setShowEmojis((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#777777] dark:text-white hover:bg-[#F0F2F5] dark:hover:bg-[#1F1F1F] hover:text-[#202124] transition"
              >
                <span className="text-sm">😊</span>
                Emoji
              </button>
              <button
                type="button"
                onClick={() => setShowFeelings((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#777777] dark:text-white hover:bg-[#F0F2F5] dark:hover:bg-[#1F1F1F] hover:text-[#202124] transition"
              >
                <FaceSmileIcon className="h-4 w-4 text-[#F7B928]" />
                Feeling
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-full neon-gradient-btn px-5 py-2 text-xs font-bold disabled:opacity-60"
            >
              <PaperAirplaneIcon className="h-3.5 w-3.5" />
              {submitting ? "Posting..." : "Post"}
            </button>
          </div>
        </div>
      </div>

      <ImageCropModal
        isOpen={Boolean(cropSrc)}
        imageSrc={cropSrc}
        mode="post"
        onCancel={() => {
          setCropSrc("");
          if (fileInputRef.current) fileInputRef.current.value = "";
        }}
        onCropComplete={(cropped) => {
          setImageUrl(cropped);
          setCropSrc("");
          if (fileInputRef.current) fileInputRef.current.value = "";
        }}
      />
    </form>
  );
}
