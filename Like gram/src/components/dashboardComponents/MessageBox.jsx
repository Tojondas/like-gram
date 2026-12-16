import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  getMessagesWith,
  getLatestConversationActivity,
  markMessagesRead,
  sendMessageTo,
  uploadChatMediaCall,
  editMessageCall,
  deleteMessageForMeCall,
  deleteMessageForEveryoneCall,
  deleteConversationForMeCall,
} from "../../api/socialHandler";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { sanitizeMediaUrl } from "../../lib/security";
import { formatLastSeen, isUserOnline } from "../../lib/presence";
import {
  PaperAirplaneIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  LockClosedIcon,
  ArrowLeftIcon,
  PhoneIcon,
  VideoCameraIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  PhotoIcon,
  FaceSmileIcon,
  MagnifyingGlassIcon,
  MicrophoneIcon,
  StopIcon,
  PaperClipIcon,
  DocumentTextIcon,
  ArrowDownTrayIcon,
  EyeIcon,
  ArrowUturnRightIcon,
  SwatchIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { toast } from "react-toastify";

function PinIcon({ className = "h-4 w-4", filled = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

function parseForwardedText(content) {
  if (typeof content !== "string") return { forwarded: false, text: "" };
  if (content.startsWith("__LG_FWD__::")) {
    return { forwarded: true, text: content.slice("__LG_FWD__::".length) };
  }
  return { forwarded: false, text: content };
}

const WALLPAPER_PRESETS = [
  { id: "default", label: "Mint & White", style: "linear-gradient(180deg, #F0FDF4 0%, #FFFFFF 100%)" },
  { id: "emerald", label: "Soft Green", style: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)" },
  { id: "sky", label: "Sky Breeze", style: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)" },
  { id: "lavender", label: "Lavender", style: "linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)" },
  { id: "warm", label: "Warm Cream", style: "linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)" },
  { id: "rose", label: "Soft Rose", style: "linear-gradient(135deg, #FFF1F2 0%, #FFE4E6 100%)" },
];

const CHAT_EMOJIS = [
  "😀", "😂", "🤣", "😍", "🥰", "😘", "😎", "🤩",
  "🥳", "😭", "🙏", "❤️", "🔥", "💯", "👍", "👏",
  "🎉", "✨", "🤝", "💪", "🙌", "🤔", "😴", "😱",
  "👀", "🚀", "☕", "🍕", "🎂", "💐", "🌟", "👋",
];

const CHAT_STICKERS = [
  { id: "love", emoji: "❤️", label: "Love You", bg: "from-[#FF4D6D] to-[#E11D48]" },
  { id: "haha", emoji: "😂", label: "Haha!", bg: "from-[#F59E0B] to-[#D97706]" },
  { id: "fire", emoji: "🔥", label: "So Cool!", bg: "from-[#F97316] to-[#EA580C]" },
  { id: "party", emoji: "🥳", label: "Party!", bg: "from-[#8B5CF6] to-[#6D28D9]" },
  { id: "ok", emoji: "👍", label: "Okay!", bg: "from-[#0866FF] to-[#0284C7]" },
  { id: "thanks", emoji: "🙏", label: "Thank You", bg: "from-[#10B981] to-[#059669]" },
  { id: "hug", emoji: "🤗", label: "Big Hug", bg: "from-[#EC4899] to-[#BE185D]" },
  { id: "hi", emoji: "👋", label: "Hello!", bg: "from-[#0EA5E9] to-[#2563EB]" },
];

const CHAT_GIFS = [
  { id: "g-party", emoji: "🎉", label: "Celebration!", bg: "from-[#6366F1] via-[#8B5CF6] to-[#EC4899]", anim: "animate-bounce" },
  { id: "g-heart", emoji: "💖", label: "Sending Love", bg: "from-[#F43F5E] to-[#FB7185]", anim: "animate-pulse" },
  { id: "g-laugh", emoji: "🤣", label: "LOOOL", bg: "from-[#F59E0B] to-[#FBBF24]", anim: "animate-bounce" },
  { id: "g-cool", emoji: "😎", label: "Swag", bg: "from-[#0F172A] to-[#1E3A8A]", anim: "animate-pulse" },
  { id: "g-fire", emoji: "🔥", label: "Lit!", bg: "from-[#DC2626] to-[#F97316]", anim: "animate-pulse" },
  { id: "g-clap", emoji: "👏", label: "Bravo!", bg: "from-[#059669] to-[#34D399]", anim: "animate-bounce" },
  { id: "g-gm", emoji: "☀️", label: "Good Morning", bg: "from-[#F59E0B] to-[#EA580C]", anim: "animate-spin" },
  { id: "g-gn", emoji: "🌙", label: "Good Night", bg: "from-[#1E1B4B] to-[#312E81]", anim: "animate-pulse" },
];

function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileBadge(fileName = "") {
  const ext = String(fileName).split(".").pop()?.toUpperCase() || "FILE";
  return ext.slice(0, 5);
}

async function triggerFileDownload(url, fileName = "attachment") {
  try {
    const resp = await fetch(url);
    const blob = await resp.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = fileName || "attachment";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function formatVoiceDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const mins = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, "0");
  return `${mins}:${rem}`;
}

function parseMessageMedia(content) {
  if (typeof content !== "string" || !content.startsWith("__LG_MEDIA__::")) {
    return null;
  }
  try {
    const parsed = JSON.parse(content.slice("__LG_MEDIA__::".length));
    const type = ["image", "video", "audio", "gif", "sticker", "file"].includes(parsed?.type)
      ? parsed.type
      : "image";
    const safeUrl = parsed?.url ? sanitizeMediaUrl(parsed.url) : "";
    if ((type === "image" || type === "video" || type === "audio" || type === "file") && !safeUrl) {
      return null;
    }
    if (type === "gif" && !safeUrl && !parsed?.emoji) return null;
    if (type === "sticker" && !safeUrl && !parsed?.emoji) return null;
    return {
      type,
      url: safeUrl,
      emoji: typeof parsed?.emoji === "string" ? parsed.emoji : "",
      label: typeof parsed?.label === "string" ? parsed.label : "",
      bg: typeof parsed?.bg === "string" ? parsed.bg : "",
      anim: typeof parsed?.anim === "string" ? parsed.anim : "",
      duration: typeof parsed?.duration === "number" ? parsed.duration : null,
      fileName: typeof parsed?.fileName === "string" ? parsed.fileName : "",
      fileSize: typeof parsed?.fileSize === "number" ? parsed.fileSize : null,
      mimeType: typeof parsed?.mimeType === "string" ? parsed.mimeType : "",
      caption: typeof parsed?.caption === "string" ? parsed.caption : "",
      forwarded: Boolean(parsed?.forwarded),
    };
  } catch {
    return null;
  }
}

export default function MessageBox({
  user,
  people,
  selectedPeer,
  onSelectPeer,
  onlineUsers,
  onStartCall,
  onStartGroupCall,
}) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(selectedPeer));
  const [editingMsg, setEditingMsg] = useState(null); // { id, content }
  const [activeActionMsgId, setActiveActionMsgId] = useState(null);
  const [hiddenPeerIds, setHiddenPeerIds] = useState([]);
  const [pendingMedia, setPendingMedia] = useState(null); // { type: "image"|"video", file, url, name }
  const [pickerTab, setPickerTab] = useState(null); // null | "emoji" | "sticker" | "gif"
  const [gifUrlInput, setGifUrlInput] = useState("");
  const [gifSearch, setGifSearch] = useState("");
  const [globalGifs, setGlobalGifs] = useState([]);
  const [globalStickers, setGlobalStickers] = useState([]);
  const [loadingGifs, setLoadingGifs] = useState(false);
  const [gifNeedsKey, setGifNeedsKey] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [previewAttachment, setPreviewAttachment] = useState(null); // { url, type, fileName, mimeType }
  const [conversationMeta, setConversationMeta] = useState({}); // { [peerId]: { lastAt, lastMessage, unreadCount } }
  const [pinnedChatIds, setPinnedChatIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("likegram_pinned_chats") || "[]");
    } catch {
      return [];
    }
  });
  const [pinnedMessages, setPinnedMessages] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("likegram_pinned_msgs") || "{}");
    } catch {
      return {};
    }
  });
  const [wallpapers, setWallpapers] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("likegram_chat_wallpapers") || "{}");
    } catch {
      return {};
    }
  });
  const [showWallpaperModal, setShowWallpaperModal] = useState(false);
  const [forwardMsg, setForwardMsg] = useState(null);
  const [forwardSearch, setForwardSearch] = useState("");
  const [forwardingToId, setForwardingToId] = useState(null);
  const [showGroupCallModal, setShowGroupCallModal] = useState(false);
  const [groupCallSelectedIds, setGroupCallSelectedIds] = useState([]);
  const wallpaperInputRef = useRef(null);

  const GIF_CATEGORIES = ["Trending", "Funny", "Love", "Haha", "Celebrate", "Cool", "Sad"];

  const messagesContainerRef = useRef(null);
  const mediaInputRef = useRef(null);
  const attachFileInputRef = useRef(null);
  const pendingPreviewUrlRef = useRef(null);
  const typingChannelRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const remoteTypingTimeoutRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const voiceChunksRef = useRef([]);
  const voiceTimerRef = useRef(null);
  const recordSecondsRef = useRef(0);
  const voiceCancelRef = useRef(false);
  const activePeerRef = useRef(null);

  const bumpConversationToTop = (peerId, msg, { incrementUnread = false } = {}) => {
    if (!peerId || !msg) return;
    const ts = new Date(msg.created_at || Date.now()).getTime() || Date.now();
    setConversationMeta((prev) => {
      const existing = prev[peerId] || { lastAt: 0, lastMessage: null, unreadCount: 0 };
      const nextLastAt = Math.max(existing.lastAt || 0, ts);
      return {
        ...prev,
        [peerId]: {
          lastAt: nextLastAt,
          lastMessage: ts >= (existing.lastAt || 0) ? msg : existing.lastMessage,
          unreadCount: incrementUnread
            ? (existing.unreadCount || 0) + 1
            : existing.unreadCount || 0,
        },
      };
    });
  };

  const friendContacts = people.filter(
    (p) => p.relation === "friends" && !hiddenPeerIds.includes(p.user_id)
  );
  const rawChatPeople =
    selectedPeer &&
    !hiddenPeerIds.includes(selectedPeer.user_id) &&
    !friendContacts.some((p) => p.user_id === selectedPeer.user_id)
      ? [selectedPeer, ...friendContacts]
      : friendContacts;

  // Automatically sort conversations: Pinned chats first, then most recent message,
  // with online status as secondary tie-breaker for contacts with no messages yet.
  const chatPeople = useMemo(() => {
    const pinnedSet = new Set(pinnedChatIds.map(String));
    return [...rawChatPeople].sort((a, b) => {
      const aPin = pinnedSet.has(String(a.user_id)) ? 1 : 0;
      const bPin = pinnedSet.has(String(b.user_id)) ? 1 : 0;
      if (bPin !== aPin) return bPin - aPin;
      const ta = conversationMeta[a.user_id]?.lastAt || 0;
      const tb = conversationMeta[b.user_id]?.lastAt || 0;
      if (tb !== ta) return tb - ta;
      const aOnline = isUserOnline(a, onlineUsers) ? 1 : 0;
      const bOnline = isUserOnline(b, onlineUsers) ? 1 : 0;
      return bOnline - aOnline;
    });
  }, [rawChatPeople, conversationMeta, onlineUsers, pinnedChatIds]);

  const togglePinChat = (peerId, e) => {
    if (e) e.stopPropagation();
    const idStr = String(peerId);
    setPinnedChatIds((prev) => {
      const exists = prev.map(String).includes(idStr);
      const next = exists ? prev.filter((id) => String(id) !== idStr) : [peerId, ...prev];
      try {
        localStorage.setItem("likegram_pinned_chats", JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      toast.info(exists ? "Chat unpinned" : "Chat pinned to top!");
      return next;
    });
  };

  const togglePinMessage = (msg) => {
    if (!activePeer) return;
    setActiveActionMsgId(null);
    setPinnedMessages((prev) => {
      const current = prev[activePeer.user_id];
      const isSame = current && current.id === msg.id;
      const next = { ...prev };
      if (isSame) {
        delete next[activePeer.user_id];
        toast.info("Message unpinned");
      } else {
        next[activePeer.user_id] = { id: msg.id, content: msg.content };
        toast.success("Message pinned!");
      }
      try {
        localStorage.setItem("likegram_pinned_msgs", JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const setChatWallpaper = (peerId, value) => {
    setWallpapers((prev) => {
      const next = { ...prev };
      if (!value) delete next[peerId];
      else next[peerId] = value;
      try {
        localStorage.setItem("likegram_chat_wallpapers", JSON.stringify(next));
      } catch {
        toast.error("Image too large to save as wallpaper. Try a smaller photo.");
        return prev;
      }
      return next;
    });
  };

  const handleWallpaperPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file || !activePeer) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, 1080 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.78);
        setChatWallpaper(activePeer.user_id, { type: "image", value: compressed });
        setShowWallpaperModal(false);
        toast.success("Chat background photo updated!");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleForwardToFriend = async (targetFriend) => {
    if (!forwardMsg || forwardingToId) return;
    setForwardingToId(targetFriend.user_id);
    try {
      const media = parseMessageMedia(forwardMsg.content);
      const plain = parseForwardedText(forwardMsg.content).text;
      const res = await sendMessageTo(
        targetFriend.user_id,
        media ? media.caption || "" : `__LG_FWD__::${plain}`,
        media ? { ...media, forwarded: true } : null
      );
      if (res?.status && res.message) {
        bumpConversationToTop(targetFriend.user_id, res.message);
        toast.success(`Forwarded to ${targetFriend.first_name}!`);
        setForwardMsg(null);
      } else {
        toast.error(res?.message || "Failed to forward message");
      }
    } finally {
      setForwardingToId(null);
    }
  };

  const activePeer =
    (selectedPeer && !hiddenPeerIds.includes(selectedPeer.user_id) ? selectedPeer : null) ||
    chatPeople[0] ||
    null;

  // Initial load + global realtime listener for automatic chat list sorting
  useEffect(() => {
    if (!user?.user_id) return;
    let active = true;
    getLatestConversationActivity().then((map) => {
      if (active && map) {
        setConversationMeta(map);
      }
    });

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        active = false;
      };
    }

    const listChannel = supabase
      .channel(`chat-list-live-${user.user_id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        (payload) => {
          const m = payload.new;
          if (!m) return;
          const isSender = String(m.sender_id) === String(user.user_id);
          const isReceiver = String(m.receiver_id) === String(user.user_id);
          if (!isSender && !isReceiver) return;
          if (Array.isArray(m.deleted_for) && m.deleted_for.includes(user.user_id)) return;

          const peerId = isSender ? m.receiver_id : m.sender_id;
          const isOpenChat = String(activePeerRef.current?.user_id || "") === String(peerId);
          if (payload.eventType === "INSERT") {
            bumpConversationToTop(peerId, m, {
              incrementUnread: isReceiver && !isOpenChat && !m.read_at,
            });
          } else if (payload.eventType === "UPDATE") {
            getLatestConversationActivity().then((map) => {
              if (active && map) setConversationMeta(map);
            });
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(listChannel);
    };
  }, [user?.user_id]);

  useEffect(() => {
    if (selectedPeer) {
      setHiddenPeerIds((prev) => prev.filter((id) => id !== selectedPeer.user_id));
      setMobileShowChat(true);
    }
  }, [selectedPeer?.user_id]);

  const scrollToBottom = (smooth = false) => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  };

  const clearPendingMedia = () => {
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = null;
    }
    setPendingMedia(null);
    if (mediaInputRef.current) mediaInputRef.current.value = "";
    if (attachFileInputRef.current) attachFileInputRef.current.value = "";
  };

  const stopVoiceTracksAndTimer = () => {
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (voiceStreamRef.current) {
      voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      voiceStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
  };

  const cancelVoiceRecording = () => {
    voiceCancelRef.current = true;
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") {
      try {
        mr.stop();
      } catch {
        stopVoiceTracksAndTimer();
      }
    } else {
      stopVoiceTracksAndTimer();
    }
  };

  const stopAndSendVoiceRecording = () => {
    voiceCancelRef.current = false;
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") {
      mr.stop();
    } else {
      stopVoiceTracksAndTimer();
    }
  };

  const startVoiceRecording = async () => {
    if (!activePeer || sending || editingMsg || isRecording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Voice recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const chosenType = preferredTypes.find((t) => {
        try {
          return MediaRecorder.isTypeSupported(t);
        } catch {
          return false;
        }
      });

      const mr = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);

      voiceStreamRef.current = stream;
      mediaRecorderRef.current = mr;
      voiceChunksRef.current = [];
      voiceCancelRef.current = false;
      recordSecondsRef.current = 0;
      setRecordSeconds(0);
      setIsRecording(true);
      setPickerTab(null);
      clearPendingMedia();

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          voiceChunksRef.current.push(ev.data);
        }
      };

      mr.onstop = async () => {
        const shouldCancel = voiceCancelRef.current;
        const duration = recordSecondsRef.current;
        const chunks = voiceChunksRef.current;
        const mimeType = mr.mimeType || chosenType || "audio/webm";
        const targetPeer = activePeerRef.current;
        voiceChunksRef.current = [];
        stopVoiceTracksAndTimer();

        if (shouldCancel || !targetPeer || chunks.length === 0) return;
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 400) {
          toast.info("Voice message was too short.");
          return;
        }

        const ext = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
        const audioFile = new File([blob], `voice-${Date.now()}.${ext}`, { type: mimeType });

        setSending(true);
        const upRes = await uploadChatMediaCall(audioFile);
        if (!upRes?.status || !upRes.url) {
          setSending(false);
          toast.error(upRes?.message || "Failed to upload voice message");
          return;
        }

        const sendRes = await sendMessageTo(targetPeer.user_id, "", {
          type: "audio",
          url: upRes.url,
          duration,
        });
        setSending(false);

        if (sendRes?.status && sendRes.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === sendRes.message.id) ? prev : [...prev, sendRes.message]
          );
          bumpConversationToTop(targetPeer.user_id, sendRes.message);
        } else {
          toast.error(sendRes?.message || "Failed to send voice message");
        }
      };

      mr.start(250);
      voiceTimerRef.current = setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= 180) {
          stopAndSendVoiceRecording();
        }
      }, 1000);
    } catch (err) {
      stopVoiceTracksAndTimer();
      const msg =
        err?.name === "NotAllowedError"
          ? "Microphone permission denied. Allow mic access to record voice messages."
          : "Could not access microphone for voice recording.";
      toast.error(msg);
    }
  };

  useEffect(() => {
    activePeerRef.current = activePeer;
  }, [activePeer]);

  useEffect(() => {
    return () => {
      cancelVoiceRecording();
      if (pendingPreviewUrlRef.current) {
        URL.revokeObjectURL(pendingPreviewUrlRef.current);
        pendingPreviewUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    cancelVoiceRecording();
    if (!activePeer) {
      setMessages([]);
      return;
    }
    setIsTyping(false);
    setEditingMsg(null);
    setActiveActionMsgId(null);
    setPickerTab(null);
    clearPendingMedia();
    loadMessages(activePeer.user_id, true);

    let channel = null;
    let typingChannel = null;
    if (isSupabaseConfigured && supabase && user?.user_id) {
      channel = supabase
        .channel(`chat-${user.user_id}-${activePeer.user_id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "messages",
          },
          (payload) => {
            const m = payload.new || payload.old;
            if (!m) return;
            const isThisChat =
              (m.sender_id === user.user_id && m.receiver_id === activePeer.user_id) ||
              (m.sender_id === activePeer.user_id && m.receiver_id === user.user_id);
            if (isThisChat) {
              loadMessages(activePeer.user_id, payload.eventType === "INSERT");
            }
          }
        )
        .subscribe();

      const roomKey = [String(user.user_id), String(activePeer.user_id)].sort().join("-");
      typingChannel = supabase
        .channel(`chat-typing-${roomKey}`, { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "typing" }, ({ payload }) => {
          if (!payload || payload.sender_id !== activePeer.user_id) return;
          setIsTyping(Boolean(payload.isTyping));
          if (remoteTypingTimeoutRef.current) clearTimeout(remoteTypingTimeoutRef.current);
          if (payload.isTyping) {
            remoteTypingTimeoutRef.current = setTimeout(() => setIsTyping(false), 2800);
          }
        })
        .subscribe();
      typingChannelRef.current = typingChannel;
    }

    return () => {
      if (channel && supabase) supabase.removeChannel(channel);
      if (typingChannel && supabase) supabase.removeChannel(typingChannel);
      typingChannelRef.current = null;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (remoteTypingTimeoutRef.current) clearTimeout(remoteTypingTimeoutRef.current);
    };
  }, [activePeer?.user_id, user?.user_id]);

  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, isTyping]);

  useEffect(() => {
    if (pickerTab !== "gif" && pickerTab !== "sticker") return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoadingGifs(true);
      try {
        let authHeader = {};
        if (isSupabaseConfigured && supabase) {
          const { data } = await supabase.auth.getSession();
          if (data?.session?.access_token) {
            authHeader = { Authorization: `Bearer ${data.session.access_token}` };
          }
        }
        const q = gifSearch.trim() === "Trending" ? "" : gifSearch.trim();
        const kind = pickerTab === "sticker" ? "stickers" : "gifs";
        const resp = await fetch(
          `/api/gifs?type=${kind}&q=${encodeURIComponent(q)}&limit=18`,
          { headers: authHeader }
        );
        const json = await resp.json().catch(() => ({}));
        if (!active) return;
        setGifNeedsKey(Boolean(json?.needsKey));
        if (json?.ok && Array.isArray(json.items)) {
          if (kind === "stickers") setGlobalStickers(json.items);
          else setGlobalGifs(json.items);
        }
      } catch {
        // Fallback to built-in items silently
      } finally {
        if (active) setLoadingGifs(false);
      }
    }, 280);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pickerTab, gifSearch]);

  const loadMessages = async (peerId, shouldScroll = false) => {
    const res = await getMessagesWith(peerId);
    if (res?.status) {
      const list = res.messages || [];
      setMessages(list);
      if (shouldScroll) {
        setTimeout(() => scrollToBottom(false), 40);
      }
      const hasUnread = list.some(
        (m) => m.sender_id === peerId && m.receiver_id === user?.user_id && !m.read_at
      );
      if (hasUnread) {
        markMessagesRead(peerId);
      }
    }
  };

  const handleMediaSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) {
      toast.error("Please select a valid photo or video file.");
      if (mediaInputRef.current) mediaInputRef.current.value = "";
      return;
    }
    const maxBytes = isVideo ? 25 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(
        isVideo
          ? "Please choose a video smaller than 25MB."
          : "Please choose a photo smaller than 8MB."
      );
      if (mediaInputRef.current) mediaInputRef.current.value = "";
      return;
    }
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    pendingPreviewUrlRef.current = objectUrl;
    setPendingMedia({
      type: isVideo ? "video" : file.type === "image/gif" ? "gif" : "image",
      file,
      url: objectUrl,
      name: file.name,
      size: file.size,
      mimeType: file.type,
    });
  };

  const handleFileAttachmentSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name?.includes(".") ? file.name.split(".").pop()?.toLowerCase().trim() : "";
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    const isAudio =
      file.type.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac"].includes(ext);
    const allowedDocs = new Set([
      "pdf", "doc", "docx", "xls", "xlsx", "csv", "ppt", "pptx", "txt", "zip",
    ]);
    const isDoc =
      !isImage &&
      !isVideo &&
      !isAudio &&
      (allowedDocs.has(ext) ||
        file.type === "application/pdf" ||
        file.type.includes("word") ||
        file.type.includes("excel") ||
        file.type.includes("spreadsheet") ||
        file.type.includes("powerpoint") ||
        file.type.includes("presentation") ||
        file.type === "text/plain" ||
        file.type === "text/csv" ||
        file.type === "application/zip");

    if (!isImage && !isVideo && !isAudio && !isDoc) {
      toast.error(
        "Unsupported file. Allowed: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, GIF, MP3, WAV, images & videos."
      );
      if (attachFileInputRef.current) attachFileInputRef.current.value = "";
      return;
    }

    const maxBytes = isVideo || isDoc ? 25 * 1024 * 1024 : isAudio ? 15 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(
        isImage
          ? "Photo must be smaller than 8MB."
          : isAudio
          ? "Audio must be smaller than 15MB."
          : "File must be smaller than 25MB."
      );
      if (attachFileInputRef.current) attachFileInputRef.current.value = "";
      return;
    }

    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    pendingPreviewUrlRef.current = objectUrl;
    setPendingMedia({
      type: isVideo ? "video" : isAudio ? "audio" : file.type === "image/gif" || ext === "gif" ? "gif" : isImage ? "image" : "file",
      file,
      url: objectUrl,
      name: file.name,
      size: file.size,
      mimeType: file.type || (ext === "pdf" ? "application/pdf" : ""),
    });
  };

  const sendQuickMediaMessage = async (mediaObj) => {
    if (!activePeer || sending || editingMsg) return;
    setSending(true);
    const res = await sendMessageTo(activePeer.user_id, "", mediaObj);
    setSending(false);
    if (res?.status && res.message) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      bumpConversationToTop(activePeer.user_id, res.message);
      setPickerTab(null);
      setGifUrlInput("");
    } else {
      toast.error(res?.message || "Failed to send");
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activePeer || sending) return;
    if (!text.trim() && !pendingMedia) return;

    if (editingMsg) {
      if (!text.trim()) return;
      setSending(true);
      const res = await editMessageCall(editingMsg.id, text.trim());
      setSending(false);
      if (res?.status && res.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === editingMsg.id ? res.message : m))
        );
        setEditingMsg(null);
        setText("");
        toast.success("Message updated");
      } else {
        toast.error(res?.message || "Could not edit message");
      }
      return;
    }

    setSending(true);
    let uploadedMedia = null;
    if (pendingMedia?.file) {
      const upRes = await uploadChatMediaCall(pendingMedia.file);
      if (!upRes?.status || !upRes.url) {
        setSending(false);
        toast.error(upRes?.message || "Failed to upload photo/video");
        return;
      }
      uploadedMedia = {
        type: upRes.type,
        url: upRes.url,
        fileName: upRes.fileName || pendingMedia.name,
        fileSize: upRes.fileSize || pendingMedia.size,
        mimeType: upRes.mimeType || pendingMedia.mimeType,
        caption: text.trim(),
      };
    }

    const res = await sendMessageTo(activePeer.user_id, text.trim(), uploadedMedia);
    setSending(false);

    if (res?.status && res.message) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      bumpConversationToTop(activePeer.user_id, res.message);
      setText("");
      clearPendingMedia();
      typingChannelRef.current?.send({
        type: "broadcast",
        event: "typing",
        payload: { sender_id: user.user_id, isTyping: false },
      });
    } else {
      toast.error(res?.message || "Failed to send message");
    }
  };

  const handleDeleteForMe = async (msgId) => {
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    setActiveActionMsgId(null);
    const res = await deleteMessageForMeCall(msgId);
    if (!res?.status) {
      toast.error("Could not delete message");
      if (activePeer) loadMessages(activePeer.user_id);
    }
  };

  const handleDeleteForEveryone = async (msgId) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, deleted_for_everyone: true, content: "" } : m
      )
    );
    setActiveActionMsgId(null);
    const res = await deleteMessageForEveryoneCall(msgId);
    if (!res?.status) {
      toast.error("Could not delete message for everyone");
      if (activePeer) loadMessages(activePeer.user_id);
    }
  };

  const handleDeleteConversation = async () => {
    if (!activePeer) return;
    if (
      !window.confirm(
        `Delete this conversation with ${activePeer.first_name} from your chat list? (${activePeer.first_name} will still keep their history.)`
      )
    ) {
      return;
    }
    const peerId = activePeer.user_id;
    const res = await deleteConversationForMeCall(peerId);
    if (res?.status) {
      setMessages([]);
      setHiddenPeerIds((prev) => [...prev, peerId]);
      setMobileShowChat(false);
      onSelectPeer && onSelectPeer(null);
      toast.info("Conversation removed from your chat list");
    } else {
      toast.error(res?.message || "Could not delete conversation");
    }
  };

  return (
    <div className="rounded-none sm:rounded-2xl glass-card border-x-0 sm:border-x overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100dvh-135px)] min-h-[460px] md:h-[620px] transition-colors duration-150">
      {/* Left Conversation List */}
      <div
        className={`${
          mobileShowChat ? "hidden md:flex" : "flex"
        } md:col-span-4 flex-col h-full min-h-0 border-b md:border-b-0 md:border-r border-[#E4E6EB] dark:border-white/10 bg-transparent p-3 overflow-hidden`}
      >
        <div className="px-2 py-2 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">Chats</h3>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] dark:text-emerald-400">
            <LockClosedIcon className="h-3 w-3" />
            Private
          </span>
        </div>
        <div className="mt-1 space-y-1 flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-smooth pr-1">
          {chatPeople.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500 dark:text-slate-400">
              No friends yet. Add friends to chat privately!
            </p>
          ) : (
            chatPeople.map((p) => {
              const isSelected = activePeer?.user_id === p.user_id;
              const isPinned = pinnedChatIds.map(String).includes(String(p.user_id));
              const meta = conversationMeta[p.user_id];
              const lastMsg = meta?.lastMessage;
              const lastMedia = lastMsg && !lastMsg.deleted_for_everyone ? parseMessageMedia(lastMsg.content) : null;
              const snippet = lastMsg
                ? lastMsg.deleted_for_everyone
                  ? "Message deleted"
                  : lastMedia
                  ? lastMedia.type === "video"
                    ? "🎥 Video"
                    : lastMedia.type === "audio"
                    ? "🎤 Voice message"
                    : lastMedia.type === "file"
                    ? `📎 ${lastMedia.fileName || "File"}`
                    : lastMedia.type === "gif"
                    ? "GIF"
                    : lastMedia.type === "sticker"
                    ? "Sticker"
                    : "📷 Photo"
                  : parseForwardedText(lastMsg.content).text
                : "";
              const unread = meta?.unreadCount || 0;
              return (
                <div
                  key={p.user_id}
                  className={`group/row flex w-full items-center gap-2 rounded-xl px-2.5 py-2 transition-all duration-150 ${
                    isSelected
                      ? "bg-[#ECFDF5] dark:bg-[#064E3B]/45 border border-[#6EE7B7] dark:border-[#10B981]/45 text-[#065F46] dark:text-[#F8FAFC]"
                      : "text-slate-800 dark:text-[#CBD5E1] hover:bg-[#F0FDF4] dark:hover:bg-[#1A2742]/70 border border-transparent"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPeer(p);
                      setMobileShowChat(true);
                      setConversationMeta((prev) =>
                        prev[p.user_id]
                          ? { ...prev, [p.user_id]: { ...prev[p.user_id], unreadCount: 0 } }
                          : prev
                      );
                    }}
                    className="flex flex-1 min-w-0 items-center gap-3 text-left"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={p.profile_pic}
                        alt={p.first_name}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                      <span
                        className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#0F162B] ${
                          isUserOnline(p, onlineUsers) ? "bg-[#10B981]" : "bg-slate-400"
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold truncate dark:text-white flex items-center gap-1.5">
                          {isPinned && (
                            <span title="Pinned chat" className="text-[#059669] dark:text-emerald-400 shrink-0">
                              <PinIcon className="h-3.5 w-3.5" filled />
                            </span>
                          )}
                          <span className="truncate">{p.first_name} {p.last_name}</span>
                        </span>
                        {unread > 0 && (
                          <span className="shrink-0 rounded-full bg-[#10B981] px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                            {unread}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-xs truncate ${
                          unread > 0
                            ? "font-semibold text-[#059669] dark:text-emerald-400"
                            : snippet
                            ? "text-slate-500 dark:text-[#94A3B8]"
                            : isUserOnline(p, onlineUsers)
                            ? "text-[#10B981] dark:text-emerald-400 font-medium"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {snippet || formatLastSeen(p, onlineUsers)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => togglePinChat(p.user_id, e)}
                    title={isPinned ? "Unpin chat" : "Pin chat"}
                    className={`shrink-0 rounded-lg p-1.5 text-xs transition ${
                      isPinned
                        ? "text-[#059669] bg-[#D1FAE5] dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "opacity-0 group-hover/row:opacity-100 text-slate-400 hover:bg-[#ECFDF5] hover:text-[#059669]"
                    }`}
                  >
                    <PinIcon className="h-3.5 w-3.5" filled={isPinned} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Chat Thread */}
      <div
        className={`${
          mobileShowChat ? "flex" : "hidden md:flex"
        } md:col-span-8 flex-col h-full min-h-0 bg-transparent overflow-hidden`}
      >
        {activePeer ? (
          <>
            {/* Fixed Top Chat Header */}
            <div className="flex items-center justify-between border-b border-[#E4E6EB] dark:border-[#24344F] px-3 sm:px-5 py-3 shrink-0 bg-white/40 dark:bg-[#0F172A]/95 backdrop-blur-md">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  className="md:hidden rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-white/10 shrink-0"
                  aria-label="Back to chats"
                >
                  <ArrowLeftIcon className="h-5 w-5" />
                </button>
                <div className="relative shrink-0">
                  <img
                    src={activePeer.profile_pic}
                    alt={activePeer.first_name}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                  <span
                    className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#0F162B] ${
                      isUserOnline(activePeer, onlineUsers) ? "bg-green-500" : "bg-slate-400"
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {activePeer.first_name} {activePeer.last_name}
                  </h4>
                  <p
                    className={`text-[11px] font-medium truncate ${
                      isUserOnline(activePeer, onlineUsers)
                        ? "text-green-600 dark:text-green-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {isTyping ? "Typing..." : formatLastSeen(activePeer, onlineUsers)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => togglePinChat(activePeer.user_id, e)}
                  title={pinnedChatIds.map(String).includes(String(activePeer.user_id)) ? "Unpin Chat" : "Pin Chat"}
                  className={`rounded-full p-2 text-xs transition-colors ${
                    pinnedChatIds.map(String).includes(String(activePeer.user_id))
                      ? "bg-[#D1FAE5] text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-[#ECFDF5] dark:bg-[#1A2742] text-[#059669] dark:text-emerald-400 hover:bg-[#D1FAE5]"
                  }`}
                >
                  <PinIcon
                    className="h-4 w-4"
                    filled={pinnedChatIds.map(String).includes(String(activePeer.user_id))}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setShowWallpaperModal(true)}
                  title="Customize Chat Background (Photo or Color)"
                  className="rounded-full bg-[#ECFDF5] dark:bg-[#1A2742] p-2 text-[#059669] dark:text-emerald-400 hover:bg-[#D1FAE5] dark:hover:bg-[#24344F] transition-colors"
                >
                  <SwatchIcon className="h-4 w-4" />
                </button>
                {onStartCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, "audio")}
                      title="Voice Call"
                      className="rounded-full bg-[#ECFDF5] dark:bg-[#1A2742] p-2 text-[#059669] dark:text-emerald-400 hover:bg-[#D1FAE5] dark:hover:bg-[#24344F] transition-colors"
                    >
                      <PhoneIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, "video")}
                      title="Video Call"
                      className="rounded-full bg-[#ECFDF5] dark:bg-[#1A2742] p-2 text-[#059669] dark:text-emerald-400 hover:bg-[#D1FAE5] dark:hover:bg-[#24344F] transition-colors"
                    >
                      <VideoCameraIcon className="h-4 w-4" />
                    </button>
                    {friendContacts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setGroupCallSelectedIds([activePeer.user_id]);
                          setShowGroupCallModal(true);
                        }}
                        title="Group Video Call"
                        className="rounded-full bg-[#ECFDF5] dark:bg-[#1A2742] p-2 text-[#059669] dark:text-emerald-400 hover:bg-[#D1FAE5] dark:hover:bg-[#24344F] transition-colors"
                      >
                        <UserGroupIcon className="h-4 w-4" />
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={handleDeleteConversation}
                  title="Delete Chat"
                  className="rounded-full bg-red-50 dark:bg-red-950/40 p-2 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Pinned Message Banner */}
            {pinnedMessages[activePeer.user_id] && (
              <div className="flex items-center justify-between gap-2 px-4 py-2 bg-[#ECFDF5] dark:bg-[#064E3B]/40 border-b border-[#A7F3D0] dark:border-[#10B981]/30 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <PinIcon className="h-3.5 w-3.5 text-[#059669] dark:text-emerald-300 shrink-0" filled />
                  <span className="font-bold text-[#065F46] dark:text-emerald-300 shrink-0">Pinned:</span>
                  <span className="truncate text-[#202124] dark:text-emerald-100">
                    {pinnedMessages[activePeer.user_id].content?.startsWith("__LG_MEDIA__::")
                      ? "Pinned attachment"
                      : parseForwardedText(pinnedMessages[activePeer.user_id].content).text}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => togglePinMessage(pinnedMessages[activePeer.user_id])}
                  className="text-[11px] font-bold text-[#059669] dark:text-emerald-300 hover:underline shrink-0"
                >
                  Unpin
                </button>
              </div>
            )}

            {/* Independently Scrollable Messages Area (Light Green & White / Custom Wallpaper) */}
            <div
              ref={messagesContainerRef}
              style={(() => {
                const wp = wallpapers[activePeer.user_id];
                if (!wp) return undefined;
                if (wp.type === "image") {
                  const vis = typeof wp.opacity === "number" ? wp.opacity : 0.75;
                  const overlayAlpha = Math.max(0, Math.min(0.9, 1 - vis)).toFixed(2);
                  return {
                    backgroundImage: `linear-gradient(rgba(255,255,255,${overlayAlpha}), rgba(255,255,255,${overlayAlpha})), url(${wp.value})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  };
                }
                return { background: wp.value };
              })()}
              className="flex-1 min-h-0 p-3 sm:p-4 space-y-2.5 overflow-y-auto overscroll-contain scroll-smooth bg-[#F0FDF4] dark:bg-[#0B1120]"
            >
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ChatBubbleOvalLeftEllipsisIcon className="h-9 w-9 text-blue-300 dark:text-blue-500/50 mb-2" />
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Start a private conversation with {activePeer.first_name}
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = m.sender_id === user.user_id;
                  const showMenu = activeActionMsgId === m.id;
                  const media = !m.deleted_for_everyone ? parseMessageMedia(m.content) : null;
                  return (
                    <div
                      key={m.id}
                      className={`group animate-chat-msg flex flex-col ${isMine ? "items-end" : "items-start"}`}
                    >
                      <div
                        onClick={() =>
                          setActiveActionMsgId((cur) => (cur === m.id ? null : m.id))
                        }
                        className={`relative max-w-[82%] sm:max-w-[75%] rounded-2xl px-3.5 py-2 text-sm leading-snug cursor-pointer transition ${
                          m.deleted_for_everyone
                            ? "bg-slate-200/70 dark:bg-[#17223B] text-slate-500 dark:text-[#94A3B8] italic border border-slate-300/60 dark:border-[#24344F]"
                            : isMine
                            ? "bg-gradient-to-r from-[#10B981] to-[#16A34A] dark:bg-[#059669] dark:from-[#059669] dark:to-[#059669] text-white rounded-br-sm shadow-sm"
                            : "bg-white dark:bg-[#1A2742] text-[#202124] dark:text-[#F8FAFC] border border-[#D1FAE5] dark:border-[#2A3C5B] rounded-bl-sm shadow-xs"
                        }`}
                      >
                        {!m.deleted_for_everyone && (media?.forwarded || parseForwardedText(m.content).forwarded) && (
                          <div
                            className={`mb-1 flex items-center gap-1 text-[10px] font-semibold italic ${
                              isMine ? "text-emerald-100" : "text-[#059669] dark:text-emerald-400"
                            }`}
                          >
                            <ArrowUturnRightIcon className="h-3 w-3 shrink-0" />
                            <span>Forwarded</span>
                          </div>
                        )}
                        {m.deleted_for_everyone ? (
                          <p className="break-words">🚫 This message was deleted</p>
                        ) : media ? (
                          <div className="relative space-y-1.5">
                            {media.type !== "audio" && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveActionMsgId((cur) => (cur === m.id ? null : m.id));
                                }}
                                title="Delete media message"
                                aria-label="Delete media message"
                                className="absolute right-1.5 top-1.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white hover:bg-[#DC2626] transition"
                              >
                                <TrashIcon className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {media.type === "file" ? (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className={`flex items-center gap-2.5 rounded-xl border p-2.5 min-w-[220px] sm:min-w-[260px] ${
                                  isMine
                                    ? "border-white/25 bg-white/15 text-white"
                                    : "border-[#DCE6F7] dark:border-[#2A3C5B] bg-[#F8FAFC] dark:bg-[#131D31] text-[#0F172A] dark:text-[#F8FAFC]"
                                }`}
                              >
                                <div
                                  className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg text-[10px] font-extrabold ${
                                    isMine
                                      ? "bg-white/20 text-white"
                                      : "bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF] dark:text-[#60A5FA]"
                                  }`}
                                >
                                  <DocumentTextIcon className="h-4 w-4" />
                                  <span className="leading-none mt-0.5">
                                    {getFileBadge(media.fileName)}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold truncate">
                                    {media.fileName || "Attached File"}
                                  </p>
                                  {media.fileSize ? (
                                    <p
                                      className={`text-[10px] ${
                                        isMine ? "text-blue-100" : "text-[#64748B] dark:text-[#94A3B8]"
                                      }`}
                                    >
                                      {formatFileSize(media.fileSize)}
                                    </p>
                                  ) : null}
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewAttachment({
                                        url: media.url,
                                        type: "file",
                                        fileName: media.fileName || "Attachment",
                                        mimeType: media.mimeType || "",
                                      })
                                    }
                                    title="Preview file"
                                    aria-label="Preview file"
                                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
                                      isMine
                                        ? "bg-white/20 hover:bg-white/30 text-white"
                                        : "bg-[#E7F3FF] dark:bg-[#1A2742] hover:bg-[#DBEAFE] dark:hover:bg-[#24344F] text-[#0866FF] dark:text-[#60A5FA]"
                                    }`}
                                  >
                                    <EyeIcon className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      triggerFileDownload(media.url, media.fileName || "attachment")
                                    }
                                    title="Download file"
                                    aria-label="Download file"
                                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
                                      isMine
                                        ? "bg-white/20 hover:bg-white/30 text-white"
                                        : "bg-[#E7F3FF] dark:bg-[#1A2742] hover:bg-[#DBEAFE] dark:hover:bg-[#24344F] text-[#0866FF] dark:text-[#60A5FA]"
                                    }`}
                                  >
                                    <ArrowDownTrayIcon className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            ) : media.type === "audio" ? (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-2 min-w-[215px] sm:min-w-[255px]"
                              >
                                <span
                                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                    isMine
                                      ? "bg-white/20 text-white"
                                      : "bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF] dark:text-[#60A5FA]"
                                  }`}
                                >
                                  <MicrophoneIcon className="h-4 w-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <audio
                                    src={media.url}
                                    controls
                                    preload="metadata"
                                    className="h-8 w-full max-w-[210px]"
                                  />
                                  <div className="mt-0.5 flex items-center justify-between gap-2">
                                    <span
                                      className={`text-[10px] font-semibold truncate ${
                                        isMine ? "text-blue-100" : "text-[#64748B] dark:text-[#94A3B8]"
                                      }`}
                                    >
                                      {media.fileName
                                        ? media.fileName
                                        : media.duration !== null
                                        ? `Voice · ${formatVoiceDuration(media.duration)}`
                                        : "Audio"}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        triggerFileDownload(media.url, media.fileName || "audio.webm")
                                      }
                                      title="Download audio"
                                      className={`inline-flex items-center gap-0.5 text-[10px] font-bold hover:underline shrink-0 ${
                                        isMine ? "text-white" : "text-[#0866FF] dark:text-[#60A5FA]"
                                      }`}
                                    >
                                      <ArrowDownTrayIcon className="h-3 w-3" />
                                      Save
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : media.type === "video" ? (
                              <video
                                src={media.url}
                                controls
                                playsInline
                                onClick={(e) => e.stopPropagation()}
                                className="max-h-64 w-full rounded-xl bg-black"
                              />
                            ) : media.type === "sticker" ? (
                              media.url ? (
                                <img
                                  src={media.url}
                                  alt={media.label || "Sticker"}
                                  className="h-32 w-32 object-contain"
                                />
                              ) : (
                                <div
                                  className={`flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${
                                    media.bg || "from-[#0866FF] to-[#3B82F6]"
                                  } px-6 py-4 text-white min-w-[130px]`}
                                >
                                  <span className="text-5xl leading-none">{media.emoji}</span>
                                  {media.label && (
                                    <span className="mt-2 text-xs font-extrabold tracking-wide">
                                      {media.label}
                                    </span>
                                  )}
                                </div>
                              )
                            ) : media.type === "gif" ? (
                              media.url ? (
                                <div className="relative">
                                  <img
                                    src={media.url}
                                    alt={media.label || "GIF"}
                                    className="max-h-64 w-full rounded-xl object-contain bg-black/10"
                                  />
                                  <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                    GIF
                                  </span>
                                </div>
                              ) : (
                                <div
                                  className={`relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${
                                    media.bg || "from-[#6366F1] to-[#EC4899]"
                                  } px-7 py-5 text-white min-w-[160px]`}
                                >
                                  <span className="absolute left-2 top-2 rounded-md bg-black/45 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider">
                                    GIF
                                  </span>
                                  <span className={`text-5xl leading-none ${media.anim || "animate-bounce"}`}>
                                    {media.emoji}
                                  </span>
                                  {media.label && (
                                    <span className="mt-2.5 text-xs font-extrabold tracking-wide">
                                      {media.label}
                                    </span>
                                  )}
                                </div>
                              )
                            ) : (
                              <img
                                src={media.url}
                                alt="Shared attachment"
                                className="max-h-64 w-full rounded-xl object-contain bg-black/10"
                              />
                            )}
                            {media.caption && (
                              <p className="break-words">{media.caption}</p>
                            )}
                          </div>
                        ) : (
                          <p className="break-words">{parseForwardedText(m.content).text}</p>
                        )}
                        <div
                          className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                            m.deleted_for_everyone
                              ? "text-slate-400"
                              : isMine
                              ? "text-blue-100"
                              : "text-slate-400"
                          }`}
                        >
                          {m.edited_at && !m.deleted_for_everyone && (
                            <span className="italic opacity-85">edited ·</span>
                          )}
                          <span>
                            {new Date(m.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isMine && !m.deleted_for_everyone && (
                            <span
                              title={
                                m.read_at
                                  ? "Seen"
                                  : isUserOnline(activePeer, onlineUsers)
                                  ? "Delivered"
                                  : "Sent"
                              }
                              className={`font-bold tracking-tighter ${
                                m.read_at
                                  ? "text-cyan-200"
                                  : isUserOnline(activePeer, onlineUsers)
                                  ? "text-blue-100"
                                  : "text-blue-200/75"
                              }`}
                            >
                              {m.read_at
                                ? "✓✓"
                                : isUserOnline(activePeer, onlineUsers)
                                ? "✓✓"
                                : "✓"}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Message Pin / Forward / Edit / Delete Action Bar */}
                      {showMenu && (
                        <div className="mt-1 animate-chat-msg flex flex-wrap items-center gap-1.5 rounded-xl bg-white dark:bg-[#141D38] border border-[#D1FAE5] dark:border-white/10 px-2 py-1 shadow-md text-[11px] font-semibold">
                          {!m.deleted_for_everyone && (
                            <>
                              <button
                                type="button"
                                onClick={() => togglePinMessage(m)}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[#059669] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-white/10"
                              >
                                <PinIcon
                                  className="h-3 w-3"
                                  filled={pinnedMessages[activePeer.user_id]?.id === m.id}
                                />
                                {pinnedMessages[activePeer.user_id]?.id === m.id ? "Unpin" : "Pin"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setForwardMsg(m);
                                  setForwardSearch("");
                                  setActiveActionMsgId(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[#059669] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-white/10"
                              >
                                <ArrowUturnRightIcon className="h-3 w-3" />
                                Forward
                              </button>
                            </>
                          )}
                          {isMine && !m.deleted_for_everyone && !media && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsg({ id: m.id, content: m.content });
                                setText(m.content);
                                setActiveActionMsgId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[#0866FF] dark:text-blue-400 hover:bg-[#E7F3FF] dark:hover:bg-white/10"
                            >
                              <PencilIcon className="h-3 w-3" />
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteForMe(m.id)}
                            className="rounded-lg px-2 py-0.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                          >
                            Delete for Me
                          </button>
                          {isMine && !m.deleted_for_everyone && (
                            <button
                              type="button"
                              onClick={() => handleDeleteForEveryone(m.id)}
                              className="rounded-lg px-2 py-0.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              Delete for Everyone
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-white dark:bg-[#141D38] border border-blue-100 dark:border-white/10 px-4 py-2 text-xs text-slate-500 dark:text-slate-300">
                    {activePeer.first_name} is typing...
                  </div>
                </div>
              )}
            </div>

            {/* Fixed Bottom Message Input */}
            <div className="shrink-0 border-t border-[#E4E6EB] dark:border-white/10 bg-white/80 dark:bg-[#0D1326]/90 backdrop-blur-md">
              {editingMsg && (
                <div className="flex items-center justify-between px-4 py-1.5 bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-xs text-[#0866FF] dark:text-blue-300">
                  <span className="font-semibold truncate">
                    Editing: "{editingMsg.content}"
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMsg(null);
                      setText("");
                    }}
                    className="p-0.5 hover:bg-black/10 rounded"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
              )}
              {pendingMedia && !editingMsg && (
                <div className="flex items-center justify-between gap-3 px-3 sm:px-4 py-2 bg-[#F0F7FF] dark:bg-[#17223B] border-b border-[#DCE6F7] dark:border-[#24344F]">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {pendingMedia.type === "video" ? (
                      <video
                        src={pendingMedia.url}
                        muted
                        className="h-12 w-16 rounded-lg object-cover bg-black shrink-0"
                      />
                    ) : pendingMedia.type === "audio" ? (
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E7F3FF] dark:bg-[#1A2742] text-[#0866FF] dark:text-[#60A5FA]">
                          <MicrophoneIcon className="h-5 w-5" />
                        </span>
                        <audio src={pendingMedia.url} controls className="h-8 max-w-[200px]" />
                      </div>
                    ) : pendingMedia.type === "file" ? (
                      <span className="inline-flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-[#E7F3FF] dark:bg-[#1A2742] text-[#0866FF] dark:text-[#60A5FA] text-[9px] font-extrabold">
                        <DocumentTextIcon className="h-4 w-4" />
                        <span>{getFileBadge(pendingMedia.name)}</span>
                      </span>
                    ) : (
                      <img
                        src={pendingMedia.url}
                        alt="Selected preview"
                        className="h-12 w-12 rounded-lg object-cover border border-[#DCE6F7] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {pendingMedia.type === "video"
                          ? "Video ready to send"
                          : pendingMedia.type === "audio"
                          ? "Audio ready to send"
                          : pendingMedia.type === "file"
                          ? "File attached & ready to send"
                          : pendingMedia.type === "gif"
                          ? "GIF ready to send"
                          : "Photo ready to send"}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {pendingMedia.name}
                        {pendingMedia.size ? ` · ${formatFileSize(pendingMedia.size)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewAttachment({
                          url: pendingMedia.url,
                          type: pendingMedia.type,
                          fileName: pendingMedia.name,
                          mimeType: pendingMedia.mimeType || "",
                        })
                      }
                      title="Preview before sending"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE6F7] dark:border-[#24344F] bg-white dark:bg-[#1A2742] px-2 py-1 text-[11px] font-semibold text-[#0866FF] dark:text-[#60A5FA] hover:bg-[#E7F3FF] dark:hover:bg-[#24344F] transition"
                    >
                      <EyeIcon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Preview</span>
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={clearPendingMedia}
                      className="rounded-full p-1 text-[#64748B] hover:bg-black/10 dark:hover:bg-white/10 shrink-0 disabled:opacity-50"
                      aria-label="Remove attachment"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
              {pickerTab && !editingMsg && (
                <div className="border-b border-[#DCE6F7] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#0D1326] p-3">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPickerTab("emoji")}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          pickerTab === "emoji"
                            ? "bg-[#0866FF] text-white"
                            : "bg-white dark:bg-[#141D38] text-[#475569] dark:text-slate-300 border border-[#DCE6F7] dark:border-white/10 hover:bg-[#F0F7FF]"
                        }`}
                      >
                        <FaceSmileIcon className="h-4 w-4 shrink-0" />
                        <span>Emoji</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPickerTab("gif")}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          pickerTab === "gif"
                            ? "bg-[#0866FF] text-white"
                            : "bg-white dark:bg-[#141D38] text-[#475569] dark:text-slate-300 border border-[#DCE6F7] dark:border-white/10 hover:bg-[#F0F7FF]"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4 shrink-0"
                        >
                          <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" />
                          <path d="M9 9.5H6.8a1.3 1.3 0 0 0-1.3 1.3v2.4a1.3 1.3 0 0 0 1.3 1.3H9v-2.2H7.6" />
                          <path d="M12 9.5v5" />
                          <path d="M15 14.5v-5h3.2M15 12h2.4" />
                        </svg>
                        <span>GIFs</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPickerTab("sticker")}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          pickerTab === "sticker"
                            ? "bg-[#0866FF] text-white"
                            : "bg-white dark:bg-[#141D38] text-[#475569] dark:text-slate-300 border border-[#DCE6F7] dark:border-white/10 hover:bg-[#F0F7FF]"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4 shrink-0"
                        >
                          <path d="M14 21H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v7l-7 7Z" />
                          <path d="M14 21v-5a2 2 0 0 1 2-2h5" />
                          <circle cx="9" cy="10" r="0.8" fill="currentColor" stroke="none" />
                          <circle cx="15" cy="10" r="0.8" fill="currentColor" stroke="none" />
                          <path d="M9.5 14a3.2 3.2 0 0 0 5 0" />
                        </svg>
                        <span>Stickers</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPickerTab(null)}
                      className="rounded-full p-1 text-[#64748B] hover:bg-black/10 dark:hover:bg-white/10"
                      aria-label="Close picker"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </div>

                  {pickerTab === "emoji" && (
                    <div className="grid grid-cols-8 gap-1.5 max-h-40 overflow-y-auto">
                      {CHAT_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setText((prev) => `${prev}${em}`)}
                          className="rounded-lg py-1.5 text-xl hover:bg-[#E7F3FF] dark:hover:bg-white/10 transition"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  {pickerTab === "sticker" && (
                    <div className="space-y-2.5">
                      <div className="relative">
                        <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                        <input
                          type="text"
                          value={gifSearch}
                          onChange={(e) => setGifSearch(e.target.value)}
                          placeholder="Search global Stickers..."
                          className="w-full rounded-lg border border-[#DCE6F7] dark:border-white/10 bg-white dark:bg-[#141D38] py-1.5 pl-8 pr-3 text-xs text-[#0F172A] dark:text-white focus:border-[#0866FF] focus:outline-none"
                        />
                      </div>
                      {globalStickers.length > 0 && (
                        <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                          {globalStickers.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                sendQuickMediaMessage({
                                  type: "sticker",
                                  url: st.url,
                                  label: st.title,
                                })
                              }
                              className="overflow-hidden rounded-xl bg-white dark:bg-[#141D38] border border-[#DCE6F7] dark:border-white/10 p-1 hover:border-[#0866FF] transition disabled:opacity-50"
                            >
                              <img
                                src={st.previewUrl}
                                alt={st.title}
                                loading="lazy"
                                className="h-16 w-full object-contain"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-4 gap-2 max-h-36 overflow-y-auto">
                        {CHAT_STICKERS.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              sendQuickMediaMessage({
                                type: "sticker",
                                emoji: s.emoji,
                                label: s.label,
                                bg: s.bg,
                              })
                            }
                            className={`flex flex-col items-center justify-center rounded-xl bg-gradient-to-br ${s.bg} p-2.5 text-white hover:opacity-90 active:scale-95 transition disabled:opacity-50`}
                          >
                            <span className="text-2xl leading-none">{s.emoji}</span>
                            <span className="mt-1 text-[10px] font-bold truncate max-w-full">
                              {s.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {pickerTab === "gif" && (
                    <div className="space-y-2.5">
                      <div className="relative">
                        <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                        <input
                          type="text"
                          value={gifSearch}
                          onChange={(e) => setGifSearch(e.target.value)}
                          placeholder="Search global GIFs (like WhatsApp / Meta)..."
                          className="w-full rounded-lg border border-[#DCE6F7] dark:border-white/10 bg-white dark:bg-[#141D38] py-1.5 pl-8 pr-3 text-xs text-[#0F172A] dark:text-white focus:border-[#0866FF] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                        {GIF_CATEGORIES.map((cat) => {
                          const isSelected =
                            (cat === "Trending" && !gifSearch.trim()) ||
                            gifSearch.trim().toLowerCase() === cat.toLowerCase();
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setGifSearch(cat === "Trending" ? "" : cat)}
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                isSelected
                                  ? "bg-[#0866FF] text-white"
                                  : "bg-white dark:bg-[#141D38] text-[#475569] dark:text-slate-300 border border-[#DCE6F7] dark:border-white/10"
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>

                      {loadingGifs ? (
                        <div className="py-5 text-center text-xs font-medium text-[#64748B]">
                          Loading global GIFs...
                        </div>
                      ) : globalGifs.length > 0 ? (
                        <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto">
                          {globalGifs.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                sendQuickMediaMessage({
                                  type: "gif",
                                  url: g.url,
                                  label: g.title,
                                })
                              }
                              className="relative overflow-hidden rounded-lg bg-black/10 aspect-[4/3] hover:ring-2 hover:ring-[#0866FF] transition disabled:opacity-50"
                            >
                              <img
                                src={g.previewUrl}
                                alt={g.title}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute left-1 top-1 rounded bg-black/65 px-1 text-[8px] font-extrabold text-white">
                                GIF
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <>
                          {gifNeedsKey && (
                            <p className="rounded-lg bg-[#E7F3FF] dark:bg-blue-950/50 px-2.5 py-1.5 text-[11px] font-medium text-[#0866FF] dark:text-blue-300">
                              Add free <code>GIPHY_API_KEY</code> or <code>KLIPY_API_KEY</code> in Vercel Env Variables to load millions of live global GIFs.
                            </p>
                          )}
                          <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                            {CHAT_GIFS.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                disabled={sending}
                                onClick={() =>
                                  sendQuickMediaMessage({
                                    type: "gif",
                                    emoji: g.emoji,
                                    label: g.label,
                                    bg: g.bg,
                                    anim: g.anim,
                                  })
                                }
                                className={`relative flex flex-col items-center justify-center rounded-xl bg-gradient-to-br ${g.bg} p-2.5 text-white hover:opacity-90 active:scale-95 transition disabled:opacity-50`}
                              >
                                <span className="absolute left-1.5 top-1 text-[8px] font-extrabold bg-black/45 px-1 rounded">
                                  GIF
                                </span>
                                <span className={`text-2xl leading-none ${g.anim}`}>{g.emoji}</span>
                                <span className="mt-1 text-[10px] font-bold truncate max-w-full">
                                  {g.label}
                                </span>
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      <div className="flex items-center gap-1.5 pt-1 border-t border-[#DCE6F7] dark:border-white/10">
                        <input
                          type="url"
                          value={gifUrlInput}
                          onChange={(e) => setGifUrlInput(e.target.value)}
                          placeholder="Or paste GIF link (https://...gif)"
                          className="flex-1 min-w-0 rounded-lg border border-[#DCE6F7] dark:border-white/10 bg-white dark:bg-[#141D38] px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-white focus:border-[#0866FF] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={sending || !gifUrlInput.trim()}
                          onClick={() => {
                            const safe = sanitizeMediaUrl(gifUrlInput.trim());
                            if (!safe) {
                              toast.error("Please enter a valid http(s) GIF URL");
                              return;
                            }
                            sendQuickMediaMessage({ type: "gif", url: safe });
                          }}
                          className="rounded-lg bg-[#0866FF] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0756DB] disabled:opacity-50 shrink-0"
                        >
                          Send GIF
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isRecording && !editingMsg ? (
                <div className="flex items-center justify-between gap-2 p-2.5 sm:p-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] bg-[#FEF2F2] dark:bg-red-950/30">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626] animate-ping shrink-0" />
                    <span className="text-xs sm:text-sm font-bold text-[#DC2626] dark:text-red-400 tabular-nums">
                      Recording {formatVoiceDuration(recordSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={cancelVoiceRecording}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#141D38] px-3 py-1.5 text-xs font-semibold text-[#DC2626] dark:text-red-400 hover:bg-red-50 transition"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={stopAndSendVoiceRecording}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0866FF] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0756DB] transition"
                    >
                      <StopIcon className="h-3.5 w-3.5" />
                      Send Voice
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-1.5 sm:gap-2 p-2.5 sm:p-3 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
                >
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleMediaSelect}
                    className="hidden"
                  />
                  <input
                    ref={attachFileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.zip,.gif,.mp3,.wav,.ogg,.m4a,.aac,image/*,video/*,audio/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                    onChange={handleFileAttachmentSelect}
                    className="hidden"
                  />
                  {!editingMsg && (
                    <>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          if (attachFileInputRef.current) attachFileInputRef.current.value = "";
                          attachFileInputRef.current?.click();
                        }}
                        title="Pin / Attach File (PDF, DOC, Excel, PPT, MP3, WAV, GIF)"
                        aria-label="Pin or attach file"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] dark:bg-[#1A2742] text-[#059669] dark:text-emerald-400 hover:bg-[#D1FAE5] dark:hover:bg-[#24344F] disabled:opacity-50 transition"
                      >
                        <PaperClipIcon className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          if (mediaInputRef.current) mediaInputRef.current.value = "";
                          mediaInputRef.current?.click();
                        }}
                        title="Send Photo or Video"
                        aria-label="Send Photo or Video"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] dark:bg-[#1A2742] text-[#059669] dark:text-emerald-400 hover:bg-[#D1FAE5] dark:hover:bg-[#24344F] disabled:opacity-50 transition"
                      >
                        <PhotoIcon className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => setPickerTab((cur) => (cur ? null : "emoji"))}
                        title="Emoji, Stickers & GIFs"
                        aria-label="Emoji, Stickers & GIFs"
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition disabled:opacity-50 ${
                          pickerTab
                            ? "bg-[#0866FF] text-white"
                            : "bg-[#E7F3FF] dark:bg-[#141D38] text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-[#1E293B]"
                        }`}
                      >
                        <FaceSmileIcon className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={startVoiceRecording}
                        title="Record Voice Message"
                        aria-label="Record Voice Message"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#141D38] text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-[#1E293B] disabled:opacity-50 transition"
                      >
                        <MicrophoneIcon className="h-5 w-5" />
                      </button>
                    </>
                  )}
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setText(val);
                      if (!editingMsg && typingChannelRef.current && user?.user_id) {
                        typingChannelRef.current.send({
                          type: "broadcast",
                          event: "typing",
                          payload: { sender_id: user.user_id, isTyping: val.length > 0 },
                        });
                        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                        typingTimeoutRef.current = setTimeout(() => {
                          typingChannelRef.current?.send({
                            type: "broadcast",
                            event: "typing",
                            payload: { sender_id: user.user_id, isTyping: false },
                          });
                        }, 1800);
                      }
                    }}
                    placeholder={
                      editingMsg
                        ? "Update your message..."
                        : `Message ${activePeer.first_name}...`
                    }
                    className="flex-1 min-w-0 rounded-full glass-input px-4 py-2 text-sm transition-all"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] hover:bg-[#059669] text-white font-semibold px-4 py-2 text-xs shrink-0 disabled:opacity-50 transition active:scale-[0.98]"
                  >
                    <PaperAirplaneIcon className="h-4 w-4" />
                    {sending ? (pendingMedia ? "Uploading..." : "Sending...") : editingMsg ? "Save" : "Send"}
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-500 dark:text-slate-400">
            Select a friend to start chatting.
          </div>
        )}
      </div>

      {/* Attachment Preview Modal */}
      {previewAttachment &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Attachment Preview"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPreviewAttachment(null);
            }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
          >
            <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-[#DCE6F7] dark:border-[#24344F] bg-white dark:bg-[#131D31]">
              <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#24344F] px-4 py-3 bg-[#F8FAFC] dark:bg-[#0F172A]">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    {previewAttachment.fileName || "Attachment Preview"}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        previewAttachment.url,
                        previewAttachment.fileName || "attachment"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0866FF] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0756DB] transition"
                  >
                    <ArrowDownTrayIcon className="h-3.5 w-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(null)}
                    aria-label="Close preview"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE6F7] dark:border-[#24344F] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#EFF6FF] dark:hover:bg-[#1A2742]"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-auto p-4 flex items-center justify-center bg-[#F1F5F9] dark:bg-[#0B1120]">
                {previewAttachment.type === "image" || previewAttachment.type === "gif" ? (
                  <img
                    src={previewAttachment.url}
                    alt={previewAttachment.fileName}
                    className="max-h-[70dvh] max-w-full rounded-xl object-contain"
                  />
                ) : previewAttachment.type === "video" ? (
                  <video
                    src={previewAttachment.url}
                    controls
                    playsInline
                    className="max-h-[70dvh] max-w-full rounded-xl bg-black"
                  />
                ) : previewAttachment.type === "audio" ? (
                  <div className="w-full max-w-md rounded-2xl border border-[#DCE6F7] dark:border-[#24344F] bg-white dark:bg-[#1A2742] p-6 text-center space-y-3">
                    <MicrophoneIcon className="h-10 w-10 mx-auto text-[#0866FF] dark:text-[#60A5FA]" />
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      {previewAttachment.fileName}
                    </p>
                    <audio src={previewAttachment.url} controls className="w-full" />
                  </div>
                ) : (previewAttachment.fileName || "").toLowerCase().endsWith(".pdf") ||
                  previewAttachment.mimeType === "application/pdf" ? (
                  <iframe
                    src={previewAttachment.url}
                    title={previewAttachment.fileName || "PDF Preview"}
                    className="w-full h-[68dvh] rounded-xl border border-[#DCE6F7] dark:border-[#24344F] bg-white"
                  />
                ) : (
                  <div className="w-full max-w-md rounded-2xl border border-[#DCE6F7] dark:border-[#24344F] bg-white dark:bg-[#1A2742] p-6 text-center space-y-3">
                    <DocumentTextIcon className="h-12 w-12 mx-auto text-[#0866FF] dark:text-[#60A5FA]" />
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] break-all">
                      {previewAttachment.fileName}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Preview is not directly supported for this Office/archive format in the browser. Click Download or Open to view it.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <a
                        href={previewAttachment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full border border-[#DCE6F7] dark:border-[#24344F] px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#24344F]"
                      >
                        Open in New Tab
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          triggerFileDownload(
                            previewAttachment.url,
                            previewAttachment.fileName || "attachment"
                          )
                        }
                        className="rounded-full bg-[#0866FF] px-4 py-2 text-xs font-bold text-white hover:bg-[#0756DB]"
                      >
                        Download File
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Forward Message Modal */}
      {forwardMsg &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setForwardMsg(null);
            }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#D1FAE5] dark:border-[#24344F] bg-white dark:bg-[#131D31] p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-[#202124] dark:text-white flex items-center gap-1.5">
                  <ArrowUturnRightIcon className="h-4 w-4 text-[#10B981]" />
                  Forward Message
                </h4>
                <button
                  type="button"
                  onClick={() => setForwardMsg(null)}
                  className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <XMarkIcon className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={forwardSearch}
                onChange={(e) => setForwardSearch(e.target.value)}
                placeholder="Search friend..."
                className="w-full rounded-xl bg-[#F0FDF4] dark:bg-[#17223B] border border-[#D1FAE5] dark:border-[#24344F] px-3 py-2 text-xs text-[#202124] dark:text-white focus:outline-none focus:border-[#10B981]"
              />
              <div className="max-h-60 overflow-y-auto space-y-1.5">
                {friendContacts
                  .filter((f) =>
                    `${f.first_name} ${f.last_name}`.toLowerCase().includes(forwardSearch.toLowerCase())
                  )
                  .map((f) => (
                    <div
                      key={f.user_id}
                      className="flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-[#ECFDF5] dark:hover:bg-[#1E2B40]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={f.profile_pic}
                          alt={f.first_name}
                          className="h-8 w-8 rounded-full object-cover shrink-0"
                        />
                        <span className="text-xs font-bold text-[#202124] dark:text-white truncate">
                          {f.first_name} {f.last_name}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={forwardingToId === f.user_id}
                        onClick={() => handleForwardToFriend(f)}
                        className="rounded-lg bg-[#10B981] hover:bg-[#059669] px-3 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                      >
                        {forwardingToId === f.user_id ? "Sending..." : "Send"}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Custom Chat Wallpaper / Background Modal */}
      {showWallpaperModal &&
        activePeer &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowWallpaperModal(false);
            }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#D1FAE5] dark:border-[#24344F] bg-white dark:bg-[#131D31] p-4 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-[#202124] dark:text-white flex items-center gap-1.5">
                  <SwatchIcon className="h-4 w-4 text-[#10B981]" />
                  Chat Background ({activePeer.first_name})
                </h4>
                <button
                  type="button"
                  onClick={() => setShowWallpaperModal(false)}
                  className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <XMarkIcon className="h-4 w-4" />
                </button>
              </div>

              <div>
                <p className="text-[11px] font-bold text-[#777777] dark:text-slate-400 mb-2">
                  Color &amp; Gradient Themes
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {WALLPAPER_PRESETS.map((wp) => (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => {
                        setChatWallpaper(
                          activePeer.user_id,
                          wp.id === "default" ? null : { type: "color", value: wp.style }
                        );
                        setShowWallpaperModal(false);
                        toast.success(`Background set to ${wp.label}`);
                      }}
                      className="rounded-xl border border-[#D1FAE5] dark:border-[#24344F] p-1.5 text-center hover:border-[#10B981] transition"
                    >
                      <div
                        style={{ background: wp.style }}
                        className="h-10 w-full rounded-lg border border-black/10"
                      />
                      <span className="mt-1 block text-[10px] font-semibold text-[#202124] dark:text-slate-200 truncate">
                        {wp.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {wallpapers[activePeer.user_id]?.type === "image" && (
                <div className="pt-2 border-t border-[#E4E6EB] dark:border-[#24344F] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#202124] dark:text-slate-200">
                    <span>Photo Visibility / Opacity</span>
                    <span className="text-[#059669]">
                      {Math.round(
                        (typeof wallpapers[activePeer.user_id]?.opacity === "number"
                          ? wallpapers[activePeer.user_id].opacity
                          : 0.75) * 100
                      )}
                      %
                    </span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="100"
                    step="5"
                    value={Math.round(
                      (typeof wallpapers[activePeer.user_id]?.opacity === "number"
                        ? wallpapers[activePeer.user_id].opacity
                        : 0.75) * 100
                    )}
                    onChange={(e) => {
                      const pct = Number(e.target.value) / 100;
                      const current = wallpapers[activePeer.user_id];
                      if (current?.type === "image") {
                        setChatWallpaper(activePeer.user_id, { ...current, opacity: pct });
                      }
                    }}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                </div>
              )}

              <div className="pt-2 border-t border-[#E4E6EB] dark:border-[#24344F] flex items-center justify-between gap-2">
                <input
                  ref={wallpaperInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleWallpaperPhoto}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => wallpaperInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] py-2 text-xs font-bold text-white transition"
                >
                  <PhotoIcon className="h-4 w-4" />
                  Upload Custom Photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatWallpaper(activePeer.user_id, null);
                    setShowWallpaperModal(false);
                    toast.info("Background reset to Light Green & White");
                  }}
                  className="rounded-xl bg-[#F0F2F5] dark:bg-[#1E2B40] px-3 py-2 text-xs font-semibold text-[#202124] dark:text-slate-200 hover:bg-[#E4E6EB]"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Group Video Call Picker Modal */}
      {showGroupCallModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGroupCallModal(false);
            }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#D1FAE5] dark:border-[#24344F] bg-white dark:bg-[#131D31] p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-[#202124] dark:text-white flex items-center gap-1.5">
                  <UserGroupIcon className="h-4 w-4 text-[#10B981]" />
                  Start Group Video Call
                </h4>
                <button
                  type="button"
                  onClick={() => setShowGroupCallModal(false)}
                  className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <XMarkIcon className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[11px] text-[#777777] dark:text-slate-400">
                Select friends to invite into a live group video call:
              </p>
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {friendContacts.map((f) => {
                  const checked = groupCallSelectedIds.includes(f.user_id);
                  return (
                    <button
                      key={f.user_id}
                      type="button"
                      onClick={() =>
                        setGroupCallSelectedIds((prev) =>
                          prev.includes(f.user_id)
                            ? prev.filter((id) => id !== f.user_id)
                            : [...prev, f.user_id]
                        )
                      }
                      className={`flex w-full items-center justify-between rounded-xl p-2 border transition ${
                        checked
                          ? "bg-[#ECFDF5] border-[#10B981] dark:bg-emerald-950/40"
                          : "border-transparent hover:bg-[#F0FDF4] dark:hover:bg-[#1E2B40]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={f.profile_pic}
                          alt={f.first_name}
                          className="h-8 w-8 rounded-full object-cover shrink-0"
                        />
                        <span className="text-xs font-bold text-[#202124] dark:text-white truncate">
                          {f.first_name} {f.last_name}
                        </span>
                      </div>
                      <span
                        className={`h-4 w-4 rounded-full border flex items-center justify-center text-[10px] ${
                          checked
                            ? "bg-[#10B981] border-[#10B981] text-white"
                            : "border-slate-300"
                        }`}
                      >
                        {checked ? "✓" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={groupCallSelectedIds.length === 0}
                onClick={() => {
                  const selectedFriends = friendContacts.filter((f) =>
                    groupCallSelectedIds.includes(f.user_id)
                  );
                  setShowGroupCallModal(false);
                  if (onStartGroupCall) {
                    onStartGroupCall(selectedFriends, "video");
                  } else if (onStartCall && selectedFriends[0]) {
                    onStartCall(selectedFriends[0], "video");
                  }
                }}
                className="w-full rounded-xl bg-[#10B981] hover:bg-[#059669] py-2.5 text-xs font-bold text-white disabled:opacity-40 transition"
              >
                Start Group Video Call ({groupCallSelectedIds.length})
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
