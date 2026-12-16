import { useRef, useState } from "react";
import {
  XMarkIcon,
  PhotoIcon,
  GlobeAltIcon,
  UsersIcon,
  LockClosedIcon,
  PaperAirplaneIcon,
} from "@heroicons/react/24/outline";
import { createStoryCall } from "../../api/storyHandler";
import { toast } from "react-toastify";

const BG_COLORS = ["#1877F2", "#7C3AED", "#E11D48", "#059669", "#202124"];
const STORY_EMOJIS = ["😀", "😂", "😍", "🔥", "❤️", "🎉", "✨", "🙌", "🥳", "😎", "💯", "📸"];

function compressStoryImage(dataUrl, maxDim = 1080, quality = 0.82) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export default function CreateStoryModal({ isOpen, friends = [], onClose, onCreated }) {
  const [mediaType, setMediaType] = useState("text"); // text | image | video
  const [mediaUrl, setMediaUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [bgColor, setBgColor] = useState("#0866FF");
  const [privacy, setPrivacy] = useState("public"); // public | friends | custom
  const [selectedFriends, setSelectedFriends] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    if (isVideo && file.size > 4 * 1024 * 1024) {
      toast.error("Please select a short video smaller than 4MB for Stories.");
      return;
    }
    if (!isVideo && file.size > 15 * 1024 * 1024) {
      toast.error("Please select a photo smaller than 15MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result || "");
      if (isVideo) {
        setMediaUrl(raw);
        setMediaType("video");
      } else {
        const compressed = await compressStoryImage(raw);
        setMediaUrl(compressed);
        setMediaType("image");
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleFriend = (uid) => {
    setSelectedFriends((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mediaType === "text" && !caption.trim()) {
      toast.error("Write something or upload a photo/video for your story");
      return;
    }
    if (privacy === "custom" && selectedFriends.length === 0) {
      toast.error("Select at least one friend for Custom privacy");
      return;
    }

    setSubmitting(true);
    const res = await createStoryCall({
      media_url: mediaType === "text" ? null : mediaUrl,
      media_type: mediaType,
      caption: caption.trim(),
      bg_color: bgColor,
      privacy,
      allowed_viewers: privacy === "custom" ? selectedFriends : [],
    });
    setSubmitting(false);

    if (res?.status && res.story) {
      toast.success("Story shared! (Expires in 24 hours)");
      setMediaType("text");
      setMediaUrl("");
      setCaption("");
      setPrivacy("public");
      setSelectedFriends([]);
      onCreated && onCreated(res.story);
      onClose();
    } else {
      toast.error(res?.message || "Could not share story. Make sure stories table exists in Supabase.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-[#111827] dark:text-white">Create Story</h3>
            <p className="text-[11px] text-[#65676B] dark:text-neutral-400">
              Visible for 24 hours to your chosen audience
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#65676B] hover:bg-[#F0F2F5] dark:hover:bg-neutral-800"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Preview Area */}
          {mediaType === "image" && mediaUrl ? (
            <div className="relative h-56 w-full overflow-hidden rounded-xl bg-black">
              <img src={mediaUrl} alt="Story" className="h-full w-full object-contain" />
              <button
                type="button"
                onClick={() => {
                  setMediaUrl("");
                  setMediaType("text");
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-white"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>
          ) : mediaType === "video" && mediaUrl ? (
            <div className="relative h-56 w-full overflow-hidden rounded-xl bg-black">
              <video src={mediaUrl} controls className="h-full w-full object-contain" />
              <button
                type="button"
                onClick={() => {
                  setMediaUrl("");
                  setMediaType("text");
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="absolute top-2 right-2 rounded-full bg-black/70 p-1.5 text-white"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div
              style={{ backgroundColor: bgColor }}
              className="flex h-40 w-full items-center justify-center rounded-xl p-4 text-center text-white font-bold text-base shadow-inner"
            >
              {caption.trim() || "Your text story preview..."}
            </div>
          )}

          {/* Upload Photo/Video + Background Colors */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7F3FF] dark:bg-blue-950/60 px-3.5 py-2 text-xs font-semibold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE]"
            >
              <PhotoIcon className="h-4 w-4" />
              Upload Photo / Video
            </button>

            {mediaType === "text" && (
              <div className="flex items-center gap-1.5">
                {BG_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBgColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-6 w-6 rounded-full border-2 ${
                      bgColor === c ? "border-white ring-2 ring-[#0866FF]" : "border-transparent"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Caption + Emojis */}
          <div>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={
                mediaType === "text" ? "Write your story text..." : "Add a caption or emoji..."
              }
              className="w-full resize-none rounded-xl border border-[#E4E6EB] dark:border-neutral-700 bg-[#F8FAFC] dark:bg-neutral-900 px-3.5 py-2 text-sm text-[#111827] dark:text-white focus:border-[#0866FF] focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {STORY_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setCaption((prev) => `${prev}${em}`)}
                  className="rounded-lg p-1 text-base hover:bg-[#F0F2F5] dark:hover:bg-neutral-800"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {/* Privacy Selector */}
          <div>
            <label className="block text-xs font-bold text-[#111827] dark:text-white mb-1.5">
              Who can see this story?
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "public", label: "Public", icon: GlobeAltIcon },
                { id: "friends", label: "Friends", icon: UsersIcon },
                { id: "custom", label: "Custom", icon: LockClosedIcon },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = privacy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPrivacy(opt.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#0866FF] bg-[#E7F3FF] dark:bg-blue-950/60 text-[#0866FF] dark:text-blue-400"
                        : "border-[#E4E6EB] dark:border-neutral-800 text-[#65676B] dark:text-neutral-300"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {privacy === "custom" && (
              <div className="mt-2.5 max-h-32 overflow-y-auto rounded-xl border border-[#E4E6EB] dark:border-neutral-800 p-2 space-y-1">
                {friends.length === 0 ? (
                  <p className="text-xs text-[#65676B] p-1">
                    No friends yet. Add friends to use Custom privacy.
                  </p>
                ) : (
                  friends.map((f) => (
                    <label
                      key={f.user_id}
                      className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-[#F0F2F5] dark:hover:bg-neutral-900 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedFriends.includes(f.user_id)}
                        onChange={() => toggleFriend(f.user_id)}
                        className="rounded accent-[#0866FF]"
                      />
                      <img
                        src={f.profile_pic}
                        alt={f.first_name}
                        className="h-6 w-6 rounded-full object-cover"
                      />
                      <span className="text-xs font-semibold text-[#111827] dark:text-white">
                        {f.first_name} {f.last_name}
                      </span>
                    </label>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0866FF] py-2.5 text-sm font-semibold text-white hover:bg-[#0756DB] disabled:opacity-60"
          >
            <PaperAirplaneIcon className="h-4 w-4" />
            {submitting ? "Sharing Story..." : "Share to Story"}
          </button>
        </form>
      </div>
    </div>
  );
}
