import ComplexNavbar from "./common/ComplexNavbar";
import ImageCropModal from "./common/ImageCropModal";
import CreatePost from "./dashboardComponents/CreatePost";
import CardGroup from "./dashboardComponents/CardGroup";
import FriendsPanel from "./dashboardComponents/FriendsPanel";
import MessageBox from "./dashboardComponents/MessageBox";
import CallModal from "./dashboardComponents/CallModal";
import CreateStoryModal from "./dashboardComponents/CreateStoryModal";
import StoryViewerModal from "./dashboardComponents/StoryViewerModal";
import PersonalProfile from "./dashboardComponents/PersonalProfile";
import EditProfileModal from "./dashboardComponents/EditProfileModal";
import AccountSecurityModal from "./dashboardComponents/AccountSecurityModal";
import { NotificationsView } from "./dashboardComponents/ExploreSections";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import { postFetchCall } from "../api/postHandler";
import {
  updateCurrentUser,
  uploadProfileMediaCall,
  removeOldProfileMediaCall,
} from "../api/loginHandler";
import {
  getPeopleAndRequests,
  sendFriendRequest,
  respondFriendRequest,
  blockUserCall,
  updateLastSeen,
  getUnreadMessages,
  sendMessageTo,
} from "../api/socialHandler";
import { getStoriesFeed } from "../api/storyHandler";
import {
  getNotificationsCall,
  createNotificationCall,
  markNotificationReadCall,
  markAllNotificationsReadCall,
  clearAllNotificationsCall,
} from "../api/notificationHandler";
import { SearchTrie, rankFeedPosts } from "../lib/dsaEngine";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { formatLastSeen, isUserOnline } from "../lib/presence";
import {
  HomeIcon,
  UsersIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  BookmarkIcon,
  UserIcon,
  PencilSquareIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  CameraIcon,
} from "@heroicons/react/24/outline";

let sharedAudioCtx = null;
function unlockNotificationAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
  } catch {
    // Ignore audio context errors
  }
}

function playNotificationSound() {
  if (localStorage.getItem("likegram_notif_sound") === "off") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    const ctx = sharedAudioCtx;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    // Pleasant modern 3-note harmonic notification chime (C6 -> E6 -> G6)
    const notes = [
      { freq: 1046.5, start: 0, dur: 0.16, peak: 0.09 },
      { freq: 1318.5, start: 0.07, dur: 0.18, peak: 0.1 },
      { freq: 1567.98, start: 0.14, dur: 0.28, peak: 0.11 },
    ];
    notes.forEach(({ freq, start, dur, peak }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });
  } catch {
    // Ignore autoplay errors
  }
}

export default function Dashboard() {
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user_token"));
    } catch {
      return null;
    }
  });
  const [posts, setPosts] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("likegram_cache_posts") || "[]");
    } catch {
      return [];
    }
  });
  const [people, setPeople] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("likegram_cache_people") || "[]");
    } catch {
      return [];
    }
  });
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [feedSort, setFeedSort] = useState("latest"); // latest | ranked
  const [loading, setLoading] = useState(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem("likegram_cache_posts") || "[]");
      return cached.length === 0;
    } catch {
      return true;
    }
  });
  const [activeTab, setActiveTab] = useState("all"); // all | profile | friends | messages | notifications | saved | mine
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [viewedProfileUser, setViewedProfileUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [cropAvatarSrc, setCropAvatarSrc] = useState("");
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [stories, setStories] = useState([]);
  const [createStoryOpen, setCreateStoryOpen] = useState(false);
  const [viewerUserId, setViewerUserId] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem("likegram_notif_sound") !== "off"
  );
  const [notifications, setNotifications] = useState([]);
  const [callState, setCallState] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [remoteTrackTick, setRemoteTrackTick] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [audioOutputMode, setAudioOutputMode] = useState("speaker"); // "earpiece" | "speaker" | "bluetooth"
  const [videoUpgradeState, setVideoUpgradeState] = useState(null); // null | "requesting" | "incoming"
  const [facingMode, setFacingMode] = useState("user");
  const [inCallMessages, setInCallMessages] = useState([]);
  const [callParticipants, setCallParticipants] = useState([]);
  const pcRef = useRef(null);
  const callChannelRef = useRef(null);
  const outboundChannelsRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const pendingOfferRef = useRef(null);
  const pendingIceQueueRef = useRef([]);
  const callStateRef = useRef(null);
  const activeCallIdRef = useRef(null);
  const isCallerRef = useRef(false);
  const iceRestartTimerRef = useRef(null);
  const callRingTimeoutRef = useRef(null);
  const statsTimerRef = useRef(null);
  const knownReqIdsRef = useRef(new Set());
  const knownMsgIdsRef = useRef(new Set());
  const knownNotifKeysRef = useRef(new Set());
  const initialSyncDoneRef = useRef(false);
  const peopleRef = useRef([]);
  const postsRef = useRef([]);
  const storiesRef = useRef([]);

  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || "",
    last_name: user?.last_name || "",
    bio: user?.bio || "",
    dob: user?.dob || "",
    phone: user?.phone || "",
    profile_pic: user?.profile_pic || "",
    work: user?.work || "",
    location: user?.location || "",
    hometown: user?.hometown || "",
    interests: user?.interests || "",
  });

  useEffect(() => {
    const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";
    const token = localStorage.getItem("auth_token");
    if (!isLoggedIn || !token || !user) {
      navigate("/login");
      return;
    }
    loadDashboardData();
  }, []);

  useEffect(() => {
    peopleRef.current = people;
  }, [people]);

  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  useEffect(() => {
    storiesRef.current = stories;
  }, [stories]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  const pushRealtimeNotification = (dedupeKey, actorId, text, fallbackActor = "Someone") => {
    if (knownNotifKeysRef.current.has(dedupeKey)) return;
    knownNotifKeysRef.current.add(dedupeKey);
    const actor = peopleRef.current.find((p) => p.user_id === actorId);
    const actorName = actor ? `${actor.first_name} ${actor.last_name}` : fallbackActor;
    playNotificationSound();
    setNotifications((prev) => [
      {
        id: dedupeKey,
        actor: actorName,
        text,
        time: "Just now",
        unread: true,
        avatar:
          actor?.profile_pic ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(
            actorName
          )}&background=dbeafe&color=0866ff&bold=true&size=128`,
      },
      ...prev,
    ]);
  };

  const syncInFlightRef = useRef(false);

  const syncNotificationsFromData = (peopleList, unreadMsgs) => {
    setUnreadMessagesCount((unreadMsgs || []).length);
    const incomingReqs = (peopleList || []).filter((p) => p.relation === "received");
    if (!initialSyncDoneRef.current) {
      incomingReqs.forEach((p) => knownReqIdsRef.current.add(p.user_id));
      (unreadMsgs || []).forEach((m) => knownMsgIdsRef.current.add(m.id));
      initialSyncDoneRef.current = true;
      if (incomingReqs.length > 0 || (unreadMsgs || []).length > 0) {
        const initialNotifs = [
          ...incomingReqs.map((p) => ({
            id: `req-${p.user_id}`,
            actor: `${p.first_name} ${p.last_name}`,
            text: "sent you a friend request.",
            time: "Pending",
            unread: true,
            avatar: p.profile_pic,
          })),
          ...(unreadMsgs || []).slice(0, 5).map((m) => {
            const sender = (peopleList || []).find((p) => p.user_id === m.sender_id);
            return {
              id: `msg-${m.id}`,
              actor: sender ? `${sender.first_name} ${sender.last_name}` : "New Message",
              text: m.content?.startsWith("__LG_MEDIA__::")
                ? "Sent you a photo/video"
                : m.content?.slice(0, 80) || "Sent you a message",
              time: "Unread",
              unread: true,
              avatar:
                sender?.profile_pic ||
                "https://ui-avatars.com/api/?name=Message&background=dbeafe&color=0866ff&bold=true&size=128",
            };
          }),
        ];
        setNotifications(initialNotifs);
      }
      return;
    }

    incomingReqs.forEach((p) => {
      if (!knownReqIdsRef.current.has(p.user_id)) {
        knownReqIdsRef.current.add(p.user_id);
        playNotificationSound();
        setNotifications((prev) => [
          {
            id: `req-${p.user_id}-${Date.now()}`,
            actor: `${p.first_name} ${p.last_name}`,
            text: "sent you a friend request.",
            time: "Just now",
            unread: true,
            avatar: p.profile_pic,
          },
          ...prev,
        ]);
      }
    });

    (unreadMsgs || []).forEach((m) => {
      if (!knownMsgIdsRef.current.has(m.id)) {
        knownMsgIdsRef.current.add(m.id);
        playNotificationSound();
        const sender = (peopleList || []).find((p) => p.user_id === m.sender_id);
        const senderName = sender ? `${sender.first_name} ${sender.last_name}` : "Someone";
        setNotifications((prev) => [
          {
            id: `msg-${m.id}`,
            actor: senderName,
            text: m.content?.startsWith("__LG_MEDIA__::")
              ? "Sent you a photo/video"
              : m.content?.slice(0, 80) || "Sent you a message",
            time: "Just now",
            unread: true,
            avatar:
              sender?.profile_pic ||
              "https://ui-avatars.com/api/?name=Message&background=dbeafe&color=0866ff&bold=true&size=128",
          },
          ...prev,
        ]);
      }
    });
  };

  const loadDashboardData = async () => {
    if (posts.length === 0) setLoading(true);
    const [postsRes, peopleRes, unreadMsgs, notifRes] = await Promise.all([
      postFetchCall("GET"),
      getPeopleAndRequests(),
      getUnreadMessages(),
      getNotificationsCall(),
    ]);
    setLoading(false);

    if (notifRes?.status && Array.isArray(notifRes.notifications) && notifRes.notifications.length > 0) {
      setNotifications(notifRes.notifications);
    }

    if (postsRes?.status) {
      const nextPosts = postsRes.posts || [];
      setPosts(nextPosts);
      try {
        sessionStorage.setItem("likegram_cache_posts", JSON.stringify(nextPosts.slice(0, 20)));
      } catch {
        // Ignore storage quota errors
      }
    }
    if (peopleRes?.status) {
      const nextPeople = peopleRes.people || [];
      setPeople(nextPeople);
      setBlockedUsers(peopleRes.blockedUsers || []);
      syncNotificationsFromData(nextPeople, unreadMsgs);
      const friendIds = nextPeople
        .filter((p) => p.relation === "friends")
        .map((p) => p.user_id);
      getStoriesFeed(friendIds).then((sRes) => {
        if (sRes?.status) setStories(sRes.stories || []);
      });
      try {
        sessionStorage.setItem("likegram_cache_people", JSON.stringify(nextPeople));
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  const postsSyncRef = useRef({ inFlight: false, pending: false });
  const peopleSyncRef = useRef({ inFlight: false, pending: false });
  const storiesSyncRef = useRef({ inFlight: false, pending: false });

  const refreshPostsOnly = async () => {
    if (postsSyncRef.current.inFlight) {
      postsSyncRef.current.pending = true;
      return;
    }
    postsSyncRef.current.inFlight = true;
    try {
      const res = await postFetchCall("GET");
      if (res?.status) {
        const nextPosts = res.posts || [];
        setPosts(nextPosts);
        try {
          sessionStorage.setItem("likegram_cache_posts", JSON.stringify(nextPosts.slice(0, 20)));
        } catch {
          // Ignore quota errors
        }
      }
    } finally {
      postsSyncRef.current.inFlight = false;
      if (postsSyncRef.current.pending) {
        postsSyncRef.current.pending = false;
        refreshPostsOnly();
      }
    }
  };

  const refreshPeopleOnly = async () => {
    if (peopleSyncRef.current.inFlight) {
      peopleSyncRef.current.pending = true;
      return;
    }
    peopleSyncRef.current.inFlight = true;
    try {
      const [peopleRes, unreadMsgs] = await Promise.all([
        getPeopleAndRequests(),
        getUnreadMessages(),
      ]);
      if (peopleRes?.status) {
        const nextPeople = peopleRes.people || [];
        setPeople(nextPeople);
        setBlockedUsers(peopleRes.blockedUsers || []);
        syncNotificationsFromData(nextPeople, unreadMsgs);
        try {
          sessionStorage.setItem("likegram_cache_people", JSON.stringify(nextPeople));
        } catch {
          // Ignore quota errors
        }
      }
    } finally {
      peopleSyncRef.current.inFlight = false;
      if (peopleSyncRef.current.pending) {
        peopleSyncRef.current.pending = false;
        refreshPeopleOnly();
      }
    }
  };

  const refreshStoriesOnly = async () => {
    if (storiesSyncRef.current.inFlight) {
      storiesSyncRef.current.pending = true;
      return;
    }
    storiesSyncRef.current.inFlight = true;
    try {
      const friendIds = (peopleRef.current || [])
        .filter((p) => p.relation === "friends")
        .map((p) => p.user_id);
      const sRes = await getStoriesFeed(friendIds);
      if (sRes?.status) setStories(sRes.stories || []);
    } finally {
      storiesSyncRef.current.inFlight = false;
      if (storiesSyncRef.current.pending) {
        storiesSyncRef.current.pending = false;
        refreshStoriesOnly();
      }
    }
  };

  const refreshAllSilently = async () => {
    await Promise.all([refreshPostsOnly(), refreshPeopleOnly(), refreshStoriesOnly()]);
  };

  // Presence + Last Seen + WebRTC Call Signaling + Live Sync
  useEffect(() => {
    if (!user?.user_id) return;
    updateLastSeen();

    let channel = null;
    let presenceChannel = null;
    let callChannel = null;

    if (isSupabaseConfigured && supabase) {
      presenceChannel = supabase.channel("likegram-presence", {
        config: { presence: { key: String(user.user_id) } },
      });
      presenceChannel
        .on("presence", { event: "sync" }, () => {
          const state = presenceChannel.presenceState();
          setOnlineUsers(new Set(Object.keys(state)));
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            await presenceChannel.track({
              user_id: user.user_id,
              online_at: new Date().toISOString(),
            });
          }
        });

      callChannel = supabase.channel(`likegram-calls-${user.user_id}`, {
        config: { broadcast: { self: false } },
      });
      callChannelRef.current = callChannel;

      callChannel
        .on("broadcast", { event: "call-offer" }, ({ payload }) => {
          if (!payload || payload.to !== user.user_id || !payload.from || payload.from === user.user_id) {
            return;
          }
          // Prefer trusted directory profile if loaded; still allow ringing if directory is loading
          const knownCaller = peopleRef.current.find((p) => p.user_id === payload.from);
          if (peopleRef.current.length > 0 && !knownCaller) {
            // If directory already loaded and caller is blocked or non-existent, ignore
            return;
          }
          if (callStateRef.current) {
            sendCallSignal(payload.from, "call-busy", {
              from: user.user_id,
              to: payload.from,
              callId: payload.callId,
            });
            return;
          }
          if (payload.callId && activeCallIdRef.current && activeCallIdRef.current !== payload.callId) {
            pendingIceQueueRef.current = [];
          }
          if (payload.callId) {
            activeCallIdRef.current = payload.callId;
          }
          pendingOfferRef.current = payload;
          const incomingState = {
            status: "incoming",
            callId: payload.callId,
            peerId: knownCaller?.user_id || payload.from,
            peerName: knownCaller
              ? `${knownCaller.first_name} ${knownCaller.last_name}`.trim()
              : payload.fromName || "LikeGram User",
            peerAvatar: knownCaller?.profile_pic || payload.fromAvatar || "",
            callType: payload.callType === "video" ? "video" : "audio",
          };
          callStateRef.current = incomingState;
          setCallState(incomingState);
        })
        .on("broadcast", { event: "call-answer" }, async ({ payload }) => {
          if (!payload || String(payload.to) !== String(user.user_id)) return;
          if (
            !callStateRef.current ||
            String(payload.from) !== String(callStateRef.current.peerId) ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          if (pcRef.current && payload.answer) {
            try {
              const pc = pcRef.current;
              await pc.setRemoteDescription(
                new RTCSessionDescription(payload.answer)
              );
              await flushPendingIce(pc);
              setCallState((prev) =>
                prev && prev.status !== "connected"
                  ? { ...prev, status: "connecting" }
                  : prev
              );
              // Watchdog: if ICE stays in checking/new for >5.5s, trigger ICE restart
              if (iceRestartTimerRef.current) clearTimeout(iceRestartTimerRef.current);
              iceRestartTimerRef.current = setTimeout(async () => {
                iceRestartTimerRef.current = null;
                if (
                  !pcRef.current ||
                  pcRef.current !== pc ||
                  pc.signalingState === "closed" ||
                  pc.iceConnectionState === "connected" ||
                  pc.iceConnectionState === "completed"
                ) {
                  return;
                }
                try {
                  const offer = await pc.createOffer({ iceRestart: true });
                  await pc.setLocalDescription(offer);
                  await sendCallSignal(payload.from, "call-renegotiate", {
                    callId: activeCallIdRef.current,
                    from: user.user_id,
                    to: payload.from,
                    offer,
                  });
                } catch {
                  // Ignore transient ICE restart error
                }
              }, 5500);
            } catch {
              toast.error("SDP negotiation failed while connecting call");
              cleanupCall();
            }
          }
        })
        .on("broadcast", { event: "call-renegotiate" }, async ({ payload }) => {
          if (!payload || payload.to !== user.user_id || !payload.offer) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          if (pcRef.current) {
            try {
              await pcRef.current.setRemoteDescription(
                new RTCSessionDescription(payload.offer)
              );
              await flushPendingIce(pcRef.current);
              const answer = await pcRef.current.createAnswer();
              await pcRef.current.setLocalDescription(answer);
              await sendCallSignal(payload.from, "call-answer", {
                callId: activeCallIdRef.current,
                from: user.user_id,
                to: payload.from,
                answer,
              });
            } catch {
              // Ignore transient renegotiation failure
            }
          }
        })
        .on("broadcast", { event: "call-ice" }, async ({ payload }) => {
          if (!payload || String(payload.to) !== String(user.user_id) || !payload.candidate) return;
          if (
            (callStateRef.current && String(payload.from) !== String(callStateRef.current.peerId)) ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          if (pcRef.current && pcRef.current.remoteDescription) {
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
            } catch {
              // Ignore invalid/late ICE candidates
            }
          } else {
            pendingIceQueueRef.current.push(payload.candidate);
          }
        })
        .on("broadcast", { event: "call-busy" }, ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          toast.info("User is busy on another call");
          cleanupCall();
        })
        .on("broadcast", { event: "call-reject" }, ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          toast.info("Call was declined");
          cleanupCall();
        })
        .on("broadcast", { event: "call-end" }, ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          toast.info("Call ended");
          cleanupCall();
        })
        .on("broadcast", { event: "call-video-request" }, ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          setVideoUpgradeState("incoming");
        })
        .on("broadcast", { event: "call-video-reject" }, ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          setVideoUpgradeState(null);
          toast.info("Video call request was declined. Voice call continues.");
        })
        .on("broadcast", { event: "call-video-accept" }, async ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          await completeLocalVideoUpgrade(payload.from);
        })
        .on("broadcast", { event: "call-chat" }, ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (!callStateRef.current || payload.from !== callStateRef.current.peerId) return;
          setInCallMessages((prev) => [
            ...prev,
            {
              id: payload.id || `ic-${Date.now()}`,
              text: payload.text,
              senderName: payload.senderName || callStateRef.current.peerName || "Friend",
              isMine: false,
            },
          ]);
        })
        .subscribe();

      channel = supabase
        .channel(`likegram-live-${user.user_id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => {
          refreshPostsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "bookmarks" }, () => {
          refreshPostsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "likes" }, (payload) => {
          if (payload.eventType === "INSERT" && payload.new) {
            const likedPost = postsRef.current.find((p) => p.post_id === payload.new.post_id);
            if (likedPost && likedPost.user_id === user.user_id && payload.new.user_id !== user.user_id) {
              pushRealtimeNotification(
                `like-${payload.new.post_id}-${payload.new.user_id}`,
                payload.new.user_id,
                "liked your post."
              );
            }
          }
          refreshPostsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "comments" }, (payload) => {
          if (payload.eventType === "INSERT" && payload.new) {
            const commentedPost = postsRef.current.find((p) => p.post_id === payload.new.post_id);
            if (commentedPost && commentedPost.user_id === user.user_id && payload.new.user_id !== user.user_id) {
              pushRealtimeNotification(
                `comment-${payload.new.id}`,
                payload.new.user_id,
                "commented on your post."
              );
            }
          }
          refreshPostsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests" }, () => {
          refreshPeopleOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, (payload) => {
          if (payload?.eventType === "UPDATE" && payload.new) {
            applyProfilePatchToState({
              user_id: payload.new.id,
              first_name: payload.new.first_name,
              last_name: payload.new.last_name,
              bio: payload.new.bio || "",
              profile_pic: payload.new.profile_pic || "",
              cover_pic: payload.new.cover_pic || "",
              work: payload.new.work || "",
              location: payload.new.location || "",
              hometown: payload.new.hometown || "",
              interests: payload.new.interests || "",
              last_seen: payload.new.last_seen || null,
            });
          }
          refreshPeopleOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "blocked_users" }, () => {
          refreshPeopleOnly();
          refreshPostsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "stories" }, () => {
          refreshStoriesOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "reels" }, () => {
          refreshReelsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "reel_likes" }, () => {
          refreshReelsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "reel_comments" }, () => {
          refreshReelsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "reel_views" }, () => {
          refreshReelsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "follows" }, () => {
          refreshReelsOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "story_views" }, (payload) => {
          if (payload.eventType === "INSERT" && payload.new) {
            const myStory = storiesRef.current.find((s) => s.id === payload.new.story_id);
            if (myStory && myStory.user_id === user.user_id && payload.new.viewer_id !== user.user_id) {
              pushRealtimeNotification(
                `story-view-${payload.new.story_id}-${payload.new.viewer_id}`,
                payload.new.viewer_id,
                "viewed your story."
              );
            }
          }
          refreshStoriesOnly();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "story_reactions" }, (payload) => {
          if (payload.eventType === "INSERT" && payload.new) {
            const myStory = storiesRef.current.find((s) => s.id === payload.new.story_id);
            if (myStory && myStory.user_id === user.user_id && payload.new.user_id !== user.user_id) {
              const detail = payload.new.reply_text
                ? `replied to your story: "${payload.new.reply_text.slice(0, 40)}"`
                : `reacted ${payload.new.reaction || "❤️"} to your story.`;
              pushRealtimeNotification(
                `story-react-${payload.new.id}`,
                payload.new.user_id,
                detail
              );
            }
          }
          refreshStoriesOnly();
        })
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `receiver_id=eq.${user.user_id}`,
          },
          (payload) => {
            const msg = payload.new;
            if (!msg) return;
            if (knownMsgIdsRef.current.has(msg.id)) return;
            knownMsgIdsRef.current.add(msg.id);
            setUnreadMessagesCount((c) => c + 1);
            pushRealtimeNotification(
              `msg-${msg.id}`,
              msg.sender_id,
              msg.content?.startsWith("__LG_MEDIA__::")
                ? "sent you a photo/video"
                : msg.content?.slice(0, 80) || "sent you a message",
              "New Message"
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "messages",
            filter: `receiver_id=eq.${user.user_id}`,
          },
          async () => {
            const unread = await getUnreadMessages();
            setUnreadMessagesCount((unread || []).length);
          }
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.user_id}`,
          },
          async (payload) => {
            const n = payload.new;
            if (!n) return;
            const res = await getNotificationsCall();
            if (res?.status) {
              setNotifications(res.notifications || []);
            }
            const dedupeKey = `db-notif-${n.id}`;
            if (!knownNotifKeysRef.current.has(dedupeKey)) {
              knownNotifKeysRef.current.add(dedupeKey);
              playNotificationSound();
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.user_id}`,
          },
          async () => {
            const res = await getNotificationsCall();
            if (res?.status) setNotifications(res.notifications || []);
          }
        )
        .subscribe();
    }

    window.addEventListener("pointerdown", unlockNotificationAudio, { once: true });
    window.addEventListener("keydown", unlockNotificationAudio, { once: true });

    const lastSeenId = setInterval(() => {
      if (document.visibilityState === "visible") {
        updateLastSeen();
      }
    }, 30000);

    const handleFocus = () => {
      updateLastSeen();
      refreshAllSilently();
    };
    const handleBeforeUnload = () => {
      const currentCall = callStateRef.current;
      if (currentCall?.peerId) {
        sendCallSignal(currentCall.peerId, "call-end", {
          from: user.user_id,
          to: currentCall.peerId,
          callId: activeCallIdRef.current,
        });
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pagehide", handleBeforeUnload);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      handleBeforeUnload();
      if (channel && supabase) supabase.removeChannel(channel);
      if (presenceChannel && supabase) supabase.removeChannel(presenceChannel);
      if (callChannel && supabase) supabase.removeChannel(callChannel);
      clearInterval(lastSeenId);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pagehide", handleBeforeUnload);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [user?.user_id]);

  const flushPendingIce = async (pc) => {
    const queue = pendingIceQueueRef.current;
    pendingIceQueueRef.current = [];
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  };

  const getSubscribedOutboundChannel = (targetUserId) => {
    const key = String(targetUserId);
    const existing = outboundChannelsRef.current.get(key);
    if (
      existing?.channel &&
      (existing.channel.state === "joined" || existing.channel.state === "joining")
    ) {
      return existing;
    }
    if (existing?.channel && supabase) {
      supabase.removeChannel(existing.channel).catch(() => {});
      outboundChannelsRef.current.delete(key);
    }

    const channel = supabase.channel(`likegram-calls-${key}`, {
      config: { broadcast: { ack: false } },
    });
    const readyPromise = new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(channel);
        }
      }, 2000);
      channel.subscribe((status) => {
        if (!settled && (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT")) {
          settled = true;
          clearTimeout(timer);
          resolve(channel);
        }
      });
    });

    const entry = { channel, readyPromise };
    outboundChannelsRef.current.set(key, entry);
    return entry;
  };

  const sendCallSignal = async (targetUserId, event, payload) => {
    if (!isSupabaseConfigured || !supabase || !targetUserId) return;
    try {
      const { channel, readyPromise } = getSubscribedOutboundChannel(targetUserId);
      await readyPromise;
      if (channel.state === "joined") {
        const sendRes = await channel.send({ type: "broadcast", event, payload });
        if (sendRes === "ok") return;
      }
      if (typeof channel.httpSend === "function") {
        await channel.httpSend(event, payload);
      } else {
        await channel.send({ type: "broadcast", event, payload });
      }
    } catch {
      // Ignore transient signaling errors
    }
  };

  const stopCallStatsMonitor = () => {
    if (statsTimerRef.current) {
      clearInterval(statsTimerRef.current);
      statsTimerRef.current = null;
    }
  };

  const startCallStatsMonitor = (pc) => {
    stopCallStatsMonitor();
    statsTimerRef.current = setInterval(async () => {
      if (!pc || pc.signalingState === "closed") {
        stopCallStatsMonitor();
        return;
      }
      try {
        const stats = await pc.getStats();
        const summary = {
          iceConnectionState: pc.iceConnectionState,
          connectionState: pc.connectionState,
          signalingState: pc.signalingState,
          senders: pc.getSenders().map((s) => s.track?.kind).filter(Boolean),
          receivers: pc.getReceivers().map((r) => r.track?.kind).filter(Boolean),
          audioPacketsSent: 0,
          audioPacketsReceived: 0,
          videoPacketsSent: 0,
          videoPacketsReceived: 0,
          selectedCandidatePair: null,
        };
        stats.forEach((report) => {
          if (report.type === "outbound-rtp" && report.kind === "audio") {
            summary.audioPacketsSent = report.packetsSent || 0;
          } else if (report.type === "inbound-rtp" && report.kind === "audio") {
            summary.audioPacketsReceived = report.packetsReceived || 0;
          } else if (report.type === "outbound-rtp" && report.kind === "video") {
            summary.videoPacketsSent = report.packetsSent || 0;
          } else if (report.type === "inbound-rtp" && report.kind === "video") {
            summary.videoPacketsReceived = report.packetsReceived || 0;
          } else if (report.type === "candidate-pair" && report.state === "succeeded") {
            summary.selectedCandidatePair = report.id;
          }
        });
        if (import.meta.env.DEV) {
          console.debug("[WebRTC Stats]", summary);
        }
      } catch {
        // Ignore transient getStats error
      }
    }, 2500);
  };

  const waitForIceGather = (pc, maxMs = 650) =>
    new Promise((resolve) => {
      if (!pc || pc.iceGatheringState === "complete") {
        resolve();
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        pc.removeEventListener?.("icegatheringstatechange", onState);
        resolve();
      };
      const onState = () => {
        if (pc.iceGatheringState === "complete") finish();
      };
      pc.addEventListener?.("icegatheringstatechange", onState);
      setTimeout(finish, maxMs);
    });

  const fetchIceServers = async () => {
    const fallbackStun = [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
    ];
    const requestTurn = async (forceRefresh = false) => {
      const headers = {};
      if (isSupabaseConfigured && supabase) {
        if (forceRefresh) {
          await supabase.auth.refreshSession().catch(() => {});
        }
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }
      }
      return fetch("/api/turn-credentials", {
        cache: "no-store",
        credentials: "include",
        headers,
      });
    };

    try {
      let res = await requestTurn(false);
      if (res.status === 401) {
        res = await requestTurn(true);
      }
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
          if (data.hasTurn === false) {
            const reason = data.turnError ? ` (${data.turnError})` : "";
            toast.warn(`TURN relay inactive${reason} — check Metered quota/keys.`);
            setCallState((prev) =>
              prev ? { ...prev, relayInfo: `STUN Only${reason}` } : prev
            );
          } else {
            setCallState((prev) =>
              prev ? { ...prev, relayInfo: "TURN Relay Active" } : prev
            );
          }
          return data.iceServers;
        }
      } else {
        setCallState((prev) =>
          prev ? { ...prev, relayInfo: `TURN API HTTP ${res.status}` } : prev
        );
      }
    } catch {
      // Fallback to STUN servers if serverless endpoint is unavailable
    }
    return fallbackStun;
  };

  const cleanupCall = () => {
    stopCallStatsMonitor();
    if (iceRestartTimerRef.current) {
      clearTimeout(iceRestartTimerRef.current);
      iceRestartTimerRef.current = null;
    }
    if (callRingTimeoutRef.current) {
      clearTimeout(callRingTimeoutRef.current);
      callRingTimeoutRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.ontrack = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (isSupabaseConfigured && supabase) {
      outboundChannelsRef.current.forEach((entry) => {
        if (entry?.channel) {
          supabase.removeChannel(entry.channel).catch(() => {});
        }
      });
    }
    outboundChannelsRef.current.clear();
    isCallerRef.current = false;
    activeCallIdRef.current = null;
    pendingOfferRef.current = null;
    pendingIceQueueRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setRemoteTrackTick(0);
    setVideoUpgradeState(null);
    setInCallMessages([]);
    setCallParticipants([]);
    setIsMuted(false);
    setIsCameraOff(false);
    setCallState(null);
  };

  const createPeerConnection = (peerId, iceServers, callId) => {
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // Ignore close error on stale peer connection
      }
      pcRef.current = null;
    }

    const pc = new RTCPeerConnection({
      iceCandidatePoolSize: 10,
      iceTransportPolicy: "all",
      iceServers,
    });
    const combinedRemoteStream = new MediaStream();
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const serialized =
          typeof event.candidate.toJSON === "function"
            ? event.candidate.toJSON()
            : event.candidate;
        sendCallSignal(peerId, "call-ice", {
          from: user.user_id,
          to: peerId,
          callId,
          candidate: serialized,
        });
      }
    };

    const syncConnectionStatus = () => {
      const iceState = pc.iceConnectionState;
      const connState = pc.connectionState;
      if (
        iceState === "connected" ||
        iceState === "completed" ||
        connState === "connected"
      ) {
        if (iceRestartTimerRef.current) {
          clearTimeout(iceRestartTimerRef.current);
          iceRestartTimerRef.current = null;
        }
        if (callRingTimeoutRef.current) {
          clearTimeout(callRingTimeoutRef.current);
          callRingTimeoutRef.current = null;
        }
        setCallState((prev) =>
          prev && prev.status !== "connected" ? { ...prev, status: "connected" } : prev
        );
      } else if (iceState === "disconnected") {
        setCallState((prev) =>
          prev && prev.status === "connected" ? { ...prev, status: "reconnecting" } : prev
        );
        if (isCallerRef.current && !iceRestartTimerRef.current) {
          iceRestartTimerRef.current = setTimeout(async () => {
            iceRestartTimerRef.current = null;
            if (!pcRef.current || pcRef.current !== pc || pc.signalingState === "closed") return;
            try {
              const offer = await pc.createOffer({ iceRestart: true });
              await pc.setLocalDescription(offer);
              await sendCallSignal(peerId, "call-renegotiate", {
                callId,
                from: user.user_id,
                to: peerId,
                offer,
              });
            } catch {
              // Ignore transient ICE restart failure
            }
          }, 2000);
        }
      } else if (iceState === "failed" || connState === "failed") {
        setCallState((prev) => (prev ? { ...prev, status: "failed" } : prev));
        toast.error("Call failed across networks. Ensure TURN server credentials are configured.");
        setTimeout(() => cleanupCall(), 1600);
      }
    };

    pc.oniceconnectionstatechange = syncConnectionStatus;
    pc.onconnectionstatechange = syncConnectionStatus;

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          track.enabled = true;
          if (!combinedRemoteStream.getTracks().some((t) => t.id === track.id)) {
            combinedRemoteStream.addTrack(track);
          }
        });
      } else if (event.track) {
        event.track.enabled = true;
        if (!combinedRemoteStream.getTracks().some((t) => t.id === event.track.id)) {
          combinedRemoteStream.addTrack(event.track);
        }
      }
      // Keep the same MediaStream object reference so <video>/<audio> never aborts playback on second track
      setRemoteStream((prev) => (prev === combinedRemoteStream ? prev : combinedRemoteStream));
      setRemoteTrackTick((t) => t + 1);
    };
    pcRef.current = pc;
    startCallStatsMonitor(pc);
    return pc;
  };

  const acquireCallMediaStream = async (callType) => {
    const audioOpts = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: audioOpts,
        video:
          callType === "video"
            ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }
            : false,
      });
    } catch {
      return await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === "video",
      });
    }
  };

  const startCall = async (peer, callType = "video") => {
    if (!isSupabaseConfigured || !callChannelRef.current) {
      toast.error("Live calling requires Supabase connection");
      return;
    }
    if (callStateRef.current || pcRef.current) {
      toast.info("You already have an active call.");
      return;
    }
    const callId = `${user.user_id}-${Date.now()}`;
    isCallerRef.current = true;
    activeCallIdRef.current = callId;
    try {
      const stream = await acquireCallMediaStream(callType);
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        toast.error("No microphone detected on your device");
        stream.getTracks().forEach((t) => t.stop());
        cleanupCall();
        return;
      }
      audioTracks.forEach((t) => {
        t.enabled = true;
      });
      if (callType === "video" && stream.getVideoTracks().length === 0) {
        toast.error("No camera detected on your device");
        stream.getTracks().forEach((t) => t.stop());
        cleanupCall();
        return;
      }

      setFacingMode("user");
      setAudioOutputMode("speaker");
      localStreamRef.current = stream;
      setLocalStream(stream);
      const callingState = {
        status: "calling",
        callId,
        peerId: peer.user_id,
        peerName: `${peer.first_name} ${peer.last_name}`,
        peerAvatar: peer.profile_pic,
        callType,
      };
      callStateRef.current = callingState;
      setCallState(callingState);

      const iceServers = await fetchIceServers();
      const pc = createPeerConnection(peer.user_id, iceServers, callId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGather(pc, 650);

      await sendCallSignal(peer.user_id, "call-offer", {
        callId,
        from: user.user_id,
        fromName: `${user.first_name} ${user.last_name}`,
        fromAvatar: user.profile_pic,
        to: peer.user_id,
        callType,
        offer: pc.localDescription || offer,
      });

      callRingTimeoutRef.current = setTimeout(() => {
        if (callStateRef.current?.status === "calling") {
          toast.info("No answer");
          endCall();
        }
      }, 45000);
    } catch (err) {
      const msg =
        err?.name === "NotAllowedError"
          ? "Microphone/camera permission denied. Please allow access in browser settings."
          : err?.name === "NotFoundError"
          ? "No microphone or camera found on this device."
          : err?.name === "NotReadableError"
          ? "Microphone or camera is already in use by another app."
          : "Please allow microphone/camera permission to make a call";
      toast.error(msg);
      cleanupCall();
    }
  };

  const acceptCall = async () => {
    const offerPayload = pendingOfferRef.current;
    if (!offerPayload || pcRef.current) return;
    const callId = offerPayload.callId || activeCallIdRef.current;
    isCallerRef.current = false;
    activeCallIdRef.current = callId;
    setCallState((prev) =>
      prev && prev.status === "incoming" ? { ...prev, status: "connecting" } : prev
    );
    try {
      const stream = await acquireCallMediaStream(offerPayload.callType);
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        toast.error("No microphone detected on your device");
        stream.getTracks().forEach((t) => t.stop());
        rejectCall();
        return;
      }
      audioTracks.forEach((t) => {
        t.enabled = true;
      });

      setFacingMode("user");
      setAudioOutputMode("speaker");
      localStreamRef.current = stream;
      setLocalStream(stream);

      const iceServers = await fetchIceServers();
      const pc = createPeerConnection(offerPayload.from, iceServers, callId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      await pc.setRemoteDescription(new RTCSessionDescription(offerPayload.offer));
      await flushPendingIce(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceGather(pc, 650);

      await sendCallSignal(offerPayload.from, "call-answer", {
        callId,
        from: user.user_id,
        to: offerPayload.from,
        answer: pc.localDescription || answer,
      });
      setCallState((prev) =>
        prev && prev.status !== "connected" ? { ...prev, status: "connecting" } : prev
      );
    } catch (err) {
      const msg =
        err?.name === "NotAllowedError"
          ? "Microphone/camera permission denied. Please allow access."
          : err?.name === "NotReadableError"
          ? "Microphone or camera is busy in another app."
          : "Could not access microphone/camera";
      toast.error(msg);
      rejectCall();
    }
  };

  const rejectCall = () => {
    if (callState?.peerId) {
      sendCallSignal(callState.peerId, "call-reject", {
        from: user.user_id,
        to: callState.peerId,
        callId: activeCallIdRef.current,
      });
    }
    cleanupCall();
  };

  const endCall = () => {
    if (callState?.peerId) {
      if (callState.status === "calling") {
        createNotificationCall({
          user_id: callState.peerId,
          type: "missed_call",
          message: `tried to ${callState.callType === "video" ? "video" : "voice"} call you (Missed Call).`,
        });
      }
      sendCallSignal(callState.peerId, "call-end", {
        from: user.user_id,
        to: callState.peerId,
        callId: activeCallIdRef.current,
      });
    }
    cleanupCall();
  };

  const toggleMute = () => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !t.enabled;
    });
    setIsMuted((m) => !m);
  };

  const toggleCamera = () => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !t.enabled;
    });
    setIsCameraOff((c) => !c);
  };

  const changeAudioOutput = (mode) => {
    setAudioOutputMode(mode);
  };

  const acquireCameraTrack = async () => {
    let camStream;
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch {
      camStream = await navigator.mediaDevices.getUserMedia({ video: true });
    }
    const videoTrack = camStream.getVideoTracks()[0];
    if (!videoTrack) throw new Error("No camera detected");
    videoTrack.enabled = true;
    return videoTrack;
  };

  const requestVideoUpgrade = () => {
    if (!callStateRef.current || callStateRef.current.status !== "connected") return;
    if (callStateRef.current.callType === "video" || videoUpgradeState) return;
    setVideoUpgradeState("requesting");
    sendCallSignal(callStateRef.current.peerId, "call-video-request", {
      from: user.user_id,
      to: callStateRef.current.peerId,
      callId: activeCallIdRef.current,
    });
  };

  const declineVideoUpgrade = () => {
    if (callStateRef.current?.peerId) {
      sendCallSignal(callStateRef.current.peerId, "call-video-reject", {
        from: user.user_id,
        to: callStateRef.current.peerId,
        callId: activeCallIdRef.current,
      });
    }
    setVideoUpgradeState(null);
  };

  const acceptVideoUpgrade = async () => {
    const activeCall = callStateRef.current;
    if (!activeCall || !pcRef.current || !localStreamRef.current) return;
    try {
      const videoTrack = await acquireCameraTrack();
      localStreamRef.current.addTrack(videoTrack);
      pcRef.current.addTrack(videoTrack, localStreamRef.current);
      setFacingMode("user");
      setIsCameraOff(false);
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      setCallState((prev) => (prev ? { ...prev, callType: "video" } : prev));
      setVideoUpgradeState(null);

      await sendCallSignal(activeCall.peerId, "call-video-accept", {
        from: user.user_id,
        to: activeCall.peerId,
        callId: activeCallIdRef.current,
      });
    } catch {
      toast.error("Could not access camera. Continuing voice call.");
      declineVideoUpgrade();
    }
  };

  const completeLocalVideoUpgrade = async (peerId) => {
    if (!pcRef.current || !localStreamRef.current) return;
    try {
      const videoTrack = await acquireCameraTrack();
      localStreamRef.current.addTrack(videoTrack);
      pcRef.current.addTrack(videoTrack, localStreamRef.current);
      setFacingMode("user");
      setIsCameraOff(false);
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      setCallState((prev) => (prev ? { ...prev, callType: "video" } : prev));
      setVideoUpgradeState(null);

      const offer = await pcRef.current.createOffer();
      await pcRef.current.setLocalDescription(offer);
      await sendCallSignal(peerId, "call-renegotiate", {
        callId: activeCallIdRef.current,
        from: user.user_id,
        to: peerId,
        offer,
      });
    } catch {
      setVideoUpgradeState(null);
      toast.error("Could not turn on camera. Continuing voice call.");
    }
  };

  const switchCamera = async () => {
    if (!localStreamRef.current) return;
    const nextMode = facingMode === "user" ? "environment" : "user";
    try {
      const newCamStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextMode },
      });
      const newVideoTrack = newCamStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      const oldVideoTrack = localStreamRef.current.getVideoTracks()[0];
      if (oldVideoTrack) {
        localStreamRef.current.removeTrack(oldVideoTrack);
        oldVideoTrack.stop();
      }
      localStreamRef.current.addTrack(newVideoTrack);

      if (pcRef.current) {
        const sender = pcRef.current
          .getSenders()
          .find((s) => s.track && s.track.kind === "video");
        if (sender) {
          await sender.replaceTrack(newVideoTrack);
        }
      }

      setFacingMode(nextMode);
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
    } catch {
      toast.info("No secondary camera available on this device");
    }
  };

  const sendInCallMessage = async (text) => {
    const activeCall = callStateRef.current;
    if (!activeCall?.peerId || !text.trim()) return;
    const msgObj = {
      id: `ic-${Date.now()}`,
      text: text.trim(),
      senderName: `${user.first_name} ${user.last_name}`.trim(),
      isMine: true,
    };
    setInCallMessages((prev) => [...prev, msgObj]);
    await sendCallSignal(activeCall.peerId, "call-chat", {
      id: msgObj.id,
      from: user.user_id,
      to: activeCall.peerId,
      senderName: msgObj.senderName,
      text: msgObj.text,
      callId: activeCallIdRef.current,
    });
    sendMessageTo(activeCall.peerId, msgObj.text, null).catch(() => {});
  };

  const inviteToCall = async (friend) => {
    if (!friend?.user_id || !callStateRef.current) return;
    setCallParticipants((prev) =>
      prev.some((p) => String(p.user_id) === String(friend.user_id))
        ? prev
        : [...prev, friend]
    );
    await createNotificationCall({
      recipient_id: friend.user_id,
      type: "incoming_call",
      title: `Group ${callStateRef.current.callType === "video" ? "Video" : "Voice"} Call Invite`,
      body: `${user.first_name} ${user.last_name} invited you to join a call`,
    }).catch(() => {});
    toast.success(`Invited ${friend.first_name} to the call!`);
  };

  const startGroupCall = async (selectedFriends = [], callType = "video") => {
    if (!selectedFriends || selectedFriends.length === 0) return;
    const [primary, ...others] = selectedFriends;
    await startCall(primary, callType);
    if (others.length > 0) {
      setCallParticipants(others);
      for (const f of others) {
        createNotificationCall({
          recipient_id: f.user_id,
          type: "incoming_call",
          title: `Group ${callType === "video" ? "Video" : "Voice"} Call`,
          body: `${user.first_name} ${user.last_name} started a group call with you`,
        }).catch(() => {});
      }
      toast.info(`Invited ${others.map((o) => o.first_name).join(", ")} to the group call!`);
    }
  };

  const refreshPeople = async () => {
    const res = await getPeopleAndRequests();
    if (res?.status) {
      setPeople(res.people || []);
      setBlockedUsers(res.blockedUsers || []);
    }
  };

  const handleBlockUser = async (targetId, name) => {
    if (!window.confirm(`Block ${name}? You won't see their posts or messages.`)) return;
    const res = await blockUserCall(targetId);
    if (res?.status) {
      toast.info(`${name} blocked.`);
      loadDashboardData();
    } else {
      toast.error(res?.message || "Could not block user");
    }
  };

  const handleQuickAddFriend = async (person) => {
    const prevPeople = people;
    setPeople((prev) =>
      prev.map((p) =>
        p.user_id === person.user_id ? { ...p, relation: "sent" } : p
      )
    );
    const res = await sendFriendRequest(person.user_id);
    if (res?.status) {
      toast.success(
        res.autoAccepted
          ? `You and ${person.first_name} are now friends!`
          : `Friend request sent to ${person.first_name}`
      );
      refreshPeople();
    } else {
      setPeople(prevPeople);
      toast.error(res?.message || "Could not send request");
    }
  };

  const handleQuickRespond = async (requestId, action, name) => {
    const prevPeople = people;
    const nextRelation = action === "accept" ? "friends" : "none";
    setPeople((prev) =>
      prev.map((p) =>
        p.request_id === requestId ? { ...p, relation: nextRelation } : p
      )
    );
    const res = await respondFriendRequest(requestId, action);
    if (res?.status) {
      if (action === "accept") toast.success(`Confirmed ${name}!`);
      else if (action === "unfriend") toast.info(`Unfriended ${name}`);
      else toast.info("Request removed");
      refreshPeople();
    } else {
      setPeople(prevPeople);
      toast.error(res?.message || "Action failed");
    }
  };

  const handlePostUpdated = (postId, patch) => {
    setPosts((prev) =>
      prev.map((p) => (p.post_id === postId ? { ...p, ...patch } : p))
    );
  };

  const handlePostDeleted = (postId) => {
    setPosts((prev) => prev.filter((p) => p.post_id !== postId));
  };

  const handleAvatarFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      e.target.value = "";
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("Image must be under 20MB");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropAvatarSrc(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  };

  const applyProfilePatchToState = (updated) => {
    if (!updated?.user_id) return;
    const uid = updated.user_id;

    setUser((prevUser) => {
      if (!prevUser || uid !== prevUser.user_id) return prevUser;
      const nextUser = { ...prevUser, ...updated };
      try {
        localStorage.setItem("user_token", JSON.stringify(nextUser));
      } catch {
        // Ignore storage quota errors
      }
      return nextUser;
    });

    setViewedProfileUser((prev) =>
      prev && prev.user_id === uid ? { ...prev, ...updated } : prev
    );

    setSelectedPeer((prev) =>
      prev && prev.user_id === uid ? { ...prev, ...updated } : prev
    );

    setPeople((prev) => {
      const next = prev.map((p) => (p.user_id === uid ? { ...p, ...updated } : p));
      try {
        sessionStorage.setItem("likegram_cache_people", JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });

    setPosts((prev) => {
      const next = prev.map((p) => {
        const nextComments = Array.isArray(p.comments_list)
          ? p.comments_list.map((c) =>
              c.user_id === uid
                ? {
                    ...c,
                    first_name: updated.first_name ?? c.first_name,
                    last_name: updated.last_name ?? c.last_name,
                    profile_pic: updated.profile_pic || c.profile_pic,
                  }
                : c
            )
          : p.comments_list;
        if (p.user_id === uid) {
          return {
            ...p,
            first_name: updated.first_name ?? p.first_name,
            last_name: updated.last_name ?? p.last_name,
            profile_pic: updated.profile_pic || p.profile_pic,
            comments_list: nextComments,
          };
        }
        return nextComments !== p.comments_list ? { ...p, comments_list: nextComments } : p;
      });
      try {
        sessionStorage.setItem("likegram_cache_posts", JSON.stringify(next.slice(0, 20)));
      } catch {
        // Ignore quota errors
      }
      return next;
    });

    setStories((prev) =>
      prev.map((s) =>
        s.user_id === uid
          ? {
              ...s,
              first_name: updated.first_name ?? s.first_name,
              last_name: updated.last_name ?? s.last_name,
              profile_pic: updated.profile_pic || s.profile_pic,
            }
          : s
      )
    );

    setReels((prev) =>
      prev.map((r) => {
        const nextComments = Array.isArray(r.comments)
          ? r.comments.map((c) =>
              c.user_id === uid
                ? {
                    ...c,
                    first_name: updated.first_name ?? c.first_name,
                    last_name: updated.last_name ?? c.last_name,
                    profile_pic: updated.profile_pic || c.profile_pic,
                  }
                : c
            )
          : r.comments;
        if (r.user_id === uid) {
          return {
            ...r,
            first_name: updated.first_name ?? r.first_name,
            last_name: updated.last_name ?? r.last_name,
            profile_pic: updated.profile_pic || r.profile_pic,
            author: r.author
              ? {
                  ...r.author,
                  first_name: updated.first_name ?? r.author.first_name,
                  last_name: updated.last_name ?? r.author.last_name,
                  profile_pic: updated.profile_pic || r.author.profile_pic,
                }
              : r.author,
            comments: nextComments,
          };
        }
        return nextComments !== r.comments ? { ...r, comments: nextComments } : r;
      })
    );

    setNotifications((prev) =>
      prev.map((n) =>
        n.actor_id === uid
          ? {
              ...n,
              avatar: updated.profile_pic || n.avatar,
              actor:
                updated.first_name !== undefined
                  ? `${updated.first_name} ${updated.last_name || ""}`.trim()
                  : n.actor,
            }
          : n
      )
    );
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      let nextAvatarUrl = profileForm.profile_pic;
      let oldPath = null;
      if (nextAvatarUrl && nextAvatarUrl.startsWith("data:image/")) {
        const upRes = await uploadProfileMediaCall(nextAvatarUrl, "avatar", user.profile_pic);
        if (!upRes?.status) {
          toast.error(upRes?.message || "Failed to upload profile photo");
          return;
        }
        nextAvatarUrl = upRes.url;
        oldPath = upRes.previousStoragePath;
      }

      const res = await updateCurrentUser({
        ...profileForm,
        profile_pic: nextAvatarUrl,
      });
      if (res?.status && res.user) {
        applyProfilePatchToState(res.user);
        setProfileModalOpen(false);
        toast.success("Profile saved!");
        if (oldPath) removeOldProfileMediaCall(oldPath);
      } else {
        toast.error(res?.message || "Failed to update profile");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateAvatar = async (avatarDataUrl) => {
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const upRes = await uploadProfileMediaCall(avatarDataUrl, "avatar", user.profile_pic, true);
      if (!upRes?.status) {
        toast.error(upRes?.message || "Failed to upload profile photo");
        return;
      }
      if (upRes.user) {
        applyProfilePatchToState(upRes.user);
        setProfileForm((p) => ({ ...p, profile_pic: upRes.user.profile_pic }));
        toast.success("Profile photo updated!");
        return;
      }
      const res = await updateCurrentUser({ profile_pic: upRes.url });
      if (res?.status && res.user) {
        applyProfilePatchToState(res.user);
        setProfileForm((p) => ({ ...p, profile_pic: res.user.profile_pic }));
        toast.success("Profile photo updated!");
        if (upRes.previousStoragePath) removeOldProfileMediaCall(upRes.previousStoragePath);
      } else {
        toast.error(res?.message || "Failed to update profile photo");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateCover = async (coverDataUrl) => {
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const upRes = await uploadProfileMediaCall(coverDataUrl, "cover", user.cover_pic, true);
      if (!upRes?.status) {
        toast.error(upRes?.message || "Failed to upload cover photo");
        return;
      }
      if (upRes.user) {
        applyProfilePatchToState(upRes.user);
        toast.success("Cover photo updated!");
        return;
      }
      const res = await updateCurrentUser({ cover_pic: upRes.url });
      if (res?.status && res.user) {
        applyProfilePatchToState(res.user);
        toast.success("Cover photo updated!");
        if (upRes.previousStoragePath) removeOldProfileMediaCall(upRes.previousStoragePath);
      } else {
        toast.error(res?.message || "Failed to update cover photo");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const openChatWith = (peer) => {
    setSelectedPeer(peer);
    setActiveTab("messages");
  };

  const openUserProfile = (targetUser) => {
    setViewedProfileUser(targetUser);
    setActiveTab("profile");
  };

  const incomingRequests = people.filter((p) => p.relation === "received");
  const suggestedPeople = people.filter((p) => p.relation === "none" || p.relation === "sent");
  const unreadNotificationsCount = notifications.filter((n) => n.unread).length;

  // Build Trie index for O(L) prefix search across posts & users
  const postTrie = useMemo(() => {
    const trie = new SearchTrie();
    for (const p of posts) {
      trie.insert(`${p.first_name} ${p.last_name} ${p.description || ""}`, p.post_id);
    }
    return trie;
  }, [posts]);

  const peopleTrie = useMemo(() => {
    const trie = new SearchTrie();
    for (const u of people) {
      trie.insert(`${u.first_name} ${u.last_name} ${u.email || ""} ${u.phone || ""}`, u.user_id);
    }
    return trie;
  }, [people]);

  const matchedPeople = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const matchedIds = peopleTrie.searchPrefix(searchQuery);
    return people.filter((u) => matchedIds.has(u.user_id));
  }, [people, peopleTrie, searchQuery]);

  const filteredPosts = useMemo(() => {
    const matchedIds = searchQuery.trim() ? postTrie.searchPrefix(searchQuery) : null;
    const base = posts.filter((post) => {
      if (activeTab === "saved" && !post.saved_by_me) return false;
      if (activeTab === "mine" && post.user_id !== user?.user_id) return false;
      if (matchedIds !== null && !matchedIds.has(post.post_id)) return false;
      return true;
    });
    return feedSort === "ranked" ? rankFeedPosts(base) : base;
  }, [posts, postTrie, searchQuery, activeTab, user?.user_id, feedSort]);

  const groupedStories = useMemo(() => {
    const byUser = new Map();
    for (const s of stories || []) {
      const uid = String(s.user_id || "");
      if (!uid) continue;
      if (!byUser.has(uid)) {
        byUser.set(uid, {
          user_id: s.user_id,
          first_name: s.first_name,
          last_name: s.last_name,
          profile_pic: s.profile_pic,
          items: [],
        });
      }
      byUser.get(uid).items.push(s);
    }
    const groups = Array.from(byUser.values());
    const myUid = String(user?.user_id || "");
    groups.sort((a, b) => {
      const aIsMe = String(a.user_id) === myUid ? 0 : 1;
      const bIsMe = String(b.user_id) === myUid ? 0 : 1;
      return aIsMe - bIsMe;
    });
    return groups;
  }, [stories, user?.user_id]);

  const activeViewerStories = useMemo(() => {
    if (!viewerUserId) return [];
    const found = groupedStories.find((g) => String(g.user_id) === String(viewerUserId));
    return found ? found.items : [];
  }, [groupedStories, viewerUserId]);

  useEffect(() => {
    const sharedPostId = new URLSearchParams(window.location.search).get("post");
    if (!sharedPostId || loading || posts.length === 0) return;
    const el = document.getElementById(`post-${sharedPostId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [loading, posts]);

  const filteredContacts = people
    .filter((p) => p.relation === "friends")
    .filter((p) => {
      if (!chatSearch.trim()) return true;
      return `${p.first_name} ${p.last_name}`
        .toLowerCase()
        .includes(chatSearch.toLowerCase());
    });

  if (!user) return null;

  const isFeedMode = activeTab === "all" || activeTab === "saved" || activeTab === "mine";

  const sidebarMenu = [
    { id: "all", label: "Home", icon: HomeIcon },
    {
      id: "friends",
      label: "Friends",
      icon: UsersIcon,
      badge: incomingRequests.length,
    },
    { id: "messages", label: "Message Box", icon: ChatBubbleOvalLeftEllipsisIcon },
    { id: "saved", label: "Saved Posts", icon: BookmarkIcon },
    { id: "mine", label: "My Posts", icon: UserIcon },
  ];

  const openProfileEditor = () => {
    setProfileForm({
      first_name: user.first_name,
      last_name: user.last_name,
      bio: user.bio || "",
      dob: user.dob || "",
      phone: user.phone || "",
      profile_pic: user.profile_pic || "",
      work: user.work || "",
      location: user.location || "",
      hometown: user.hometown || "",
      interests: user.interests || "",
    });
    setProfileModalOpen(true);
  };

  return (
    <div className="flat-dashboard min-h-screen w-full overflow-x-hidden bg-[#F0F2F5] dark:bg-[#0B1120] text-[#202124] dark:text-slate-100 transition-colors duration-150">
      <ComplexNavbar
        user={user}
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab === "profile") setViewedProfileUser(null);
          setActiveTab(tab);
        }}
        pendingRequestsCount={incomingRequests.length}
        unreadMessagesCount={unreadMessagesCount}
        unreadNotificationsCount={unreadNotificationsCount}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        matchedPeople={matchedPeople}
        onSelectPersonChat={openChatWith}
        onViewPersonProfile={openUserProfile}
        onAddFriend={handleQuickAddFriend}
        onOpenProfileModal={openProfileEditor}
        onOpenSecurityModal={() => setSecurityModalOpen(true)}
        onCreatePostClick={() => {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
      <ToastContainer position="bottom-right" autoClose={1800} hideProgressBar limit={1} />

      <div className="mx-auto w-full max-w-[1440px] px-0 sm:px-4 lg:px-6 py-2 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5">
        {/* LEFT SIDEBAR (Exact Reference Flat Facebook Rail) */}
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-[68px] lg:self-start space-y-2 pr-1">
          {/* User Profile Row */}
          <button
            type="button"
            onClick={() => {
              setViewedProfileUser(null);
              setActiveTab("profile");
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-[#E4E6EB] dark:hover:bg-[#1E2B40] transition-colors"
          >
            <img
              src={user.profile_pic}
              alt={user.first_name}
              className="h-8 w-8 rounded-full object-cover border border-[#202124]/40 shrink-0"
            />
            <span className="text-[13.5px] font-bold text-[#202124] dark:text-[#F1F5F9] truncate">
              {user.first_name} {user.last_name}
            </span>
          </button>

          {/* Navigation Menu */}
          <nav className="space-y-0.5">
            {sidebarMenu.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-[13.5px] font-semibold transition-colors ${
                    isActive
                      ? "bg-[#E7F3FF] dark:bg-[#1E3A5F] text-[#1877F2] dark:text-[#60A5FA]"
                      : "text-[#202124] dark:text-[#B6C2D2] hover:bg-[#E4E6EB] dark:hover:bg-[#1E2B40]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#202124]/25 dark:border-transparent ${
                        isActive
                          ? "bg-[#1877F2] text-white"
                          : "bg-white dark:bg-[#1E2B40] text-[#202124] dark:text-[#60A5FA]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span className="rounded-full bg-[#E41E3F] px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[#D1D5DB] dark:border-[#24344F] my-2.5 mx-2" />

          {/* Your Shortcuts Section */}
          <div className="space-y-1">
            <div className="px-2.5 py-1 text-xs font-bold text-[#777777] dark:text-[#8795A9]">
              Your shortcuts
            </div>
            <button
              type="button"
              onClick={openProfileEditor}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-[#202124] dark:text-[#B6C2D2] hover:bg-[#E4E6EB] dark:hover:bg-[#1E2B40] transition-colors"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white dark:bg-[#1E2B40] border border-[#202124]/30 text-[#1877F2]">
                <PencilSquareIcon className="h-4 w-4" />
              </span>
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() => setSecurityModalOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-[#202124] dark:text-[#B6C2D2] hover:bg-[#E4E6EB] dark:hover:bg-[#1E2B40] transition-colors"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white dark:bg-[#1E2B40] border border-[#202124]/30 text-[#1877F2]">
                <UserIcon className="h-4 w-4" />
              </span>
              Account &amp; Security
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("saved")}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-[#202124] dark:text-[#B6C2D2] hover:bg-[#E4E6EB] dark:hover:bg-[#1E2B40] transition-colors"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white dark:bg-[#1E2B40] border border-[#202124]/30 text-[#31A24C]">
                <BookmarkIcon className="h-4 w-4" />
              </span>
              Saved Posts
            </button>
          </div>
        </aside>

        {/* CENTER + RIGHT COLUMNS */}
        <main className="lg:col-span-9 min-w-0">
          {activeTab === "profile" ? (
            <PersonalProfile
              user={user}
              profileUser={
                viewedProfileUser
                  ? people.find((p) => p.user_id === viewedProfileUser.user_id) ||
                    viewedProfileUser
                  : user
              }
              posts={posts}
              setPosts={setPosts}
              people={people}
              onOpenEditProfile={openProfileEditor}
              onUpdateCover={handleUpdateCover}
              onUpdateAvatar={handleUpdateAvatar}
              uploadingMedia={savingProfile}
              onPostUpdated={handlePostUpdated}
              onPostDeleted={handlePostDeleted}
              onMessageUser={openChatWith}
              onAddFriend={handleQuickAddFriend}
              onRespondRequest={handleQuickRespond}
              onBlockUser={handleBlockUser}
              onNavigateTab={setActiveTab}
            />
          ) : activeTab === "friends" ? (
            <FriendsPanel
              people={people}
              blockedUsers={blockedUsers}
              onRefresh={() => refreshPeopleOnly()}
              onMessageUser={openChatWith}
              onViewProfile={openUserProfile}
            />
          ) : activeTab === "messages" ? (
            <MessageBox
              user={user}
              people={people}
              selectedPeer={selectedPeer}
              onSelectPeer={setSelectedPeer}
              onlineUsers={onlineUsers}
              onStartCall={startCall}
              onStartGroupCall={startGroupCall}
            />
          ) : activeTab === "notifications" ? (
            <NotificationsView
              notifications={notifications}
              soundEnabled={soundEnabled}
              onToggleSound={() => {
                unlockNotificationAudio();
                const next = !soundEnabled;
                setSoundEnabled(next);
                localStorage.setItem("likegram_notif_sound", next ? "on" : "off");
                toast.info(next ? "Notification sound enabled" : "Notification sound muted");
              }}
              onMarkOneRead={(n) => {
                setNotifications((prev) =>
                  prev.map((item) => (item.id === n.id ? { ...item, unread: false } : item))
                );
                if (n.dbId) markNotificationReadCall(n.dbId);
              }}
              onMarkAllRead={() => {
                setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
                markAllNotificationsReadCall();
                toast.success("All notifications marked as read");
              }}
              onClearAll={() => {
                setNotifications([]);
                clearAllNotificationsCall();
                toast.info("Notifications cleared");
              }}
              onActionClick={(n) => {
                if (n.type === "friend_request" || n.type === "friend_accepted") {
                  setActiveTab("friends");
                } else if (n.type === "message" || n.type === "missed_call" || n.type === "incoming_call") {
                  const peer = people.find((p) => p.user_id === n.actor_id);
                  if (peer) openChatWith(peer);
                  else setActiveTab("messages");
                } else {
                  setActiveTab("all");
                }
              }}
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* CENTRAL NEWS FEED */}
              <div className="xl:col-span-8 min-w-0 space-y-4">
                {/* Mobile/Tablet Quick Incoming Friend Requests */}
                {incomingRequests.length > 0 && (
                  <div className="xl:hidden rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-3.5 shadow-xs">
                    <div className="flex items-center justify-between mb-2.5">
                      <h3 className="text-xs font-bold text-[#1C1E21] dark:text-white">
                        Friend Requests ({incomingRequests.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("friends")}
                        className="text-xs font-semibold text-[#0866FF] hover:underline"
                      >
                        See All →
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {incomingRequests.slice(0, 2).map((p) => (
                        <div key={p.user_id} className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={p.profile_pic}
                              alt={p.first_name}
                              className="h-9 w-9 rounded-full object-cover shrink-0"
                            />
                            <span className="text-xs font-bold text-[#1C1E21] dark:text-white truncate">
                              {p.first_name} {p.last_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleQuickRespond(p.request_id, "accept", p.first_name)}
                              className="rounded-lg bg-[#0866FF] px-3 py-1.5 text-[11px] font-semibold text-white"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickRespond(p.request_id, "reject", p.first_name)}
                              className="rounded-lg bg-[#E4E6EB] dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-[#1C1E21] dark:text-slate-200"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Horizontally Scrollable Stories Strip (Mobile-friendly full width) */}
                {isFeedMode && (
                  <div className="w-full overflow-x-auto no-scrollbar px-3 sm:px-0 pb-1">
                    <div className="flex items-center gap-2.5 snap-x">
                      {/* Create Your Story Card */}
                      <button
                        type="button"
                        onClick={() => setCreateStoryOpen(true)}
                        className="relative shrink-0 w-[96px] sm:w-[106px] h-[156px] rounded-2xl overflow-hidden border border-[#DCE1E8] dark:border-[#2B3B52] bg-white dark:bg-[#131D31] shadow-xs snap-start text-left hover:opacity-95 transition"
                      >
                        <img
                          src={user.profile_pic}
                          alt={user.first_name}
                          className="h-[112px] w-full object-cover"
                        />
                        <div className="absolute top-[98px] left-1/2 -translate-x-1/2 h-7 w-7 rounded-full bg-[#1877F2] text-white border-2 border-white dark:border-[#131D31] flex items-center justify-center text-base font-bold">
                          +
                        </div>
                        <div className="pt-3.5 px-1.5 text-center text-[11px] font-bold text-[#202124] dark:text-white truncate">
                          Create story
                        </div>
                      </button>

                      {/* Individual Story Cards per Account */}
                      {groupedStories.map((group) => {
                        const s = group.items[0];
                        const isMe = String(group.user_id) === String(user?.user_id);
                        return (
                          <button
                            key={group.user_id}
                            type="button"
                            onClick={() => setViewerUserId(group.user_id)}
                            className="relative shrink-0 w-[96px] sm:w-[106px] h-[156px] rounded-2xl overflow-hidden border border-[#DCE1E8] dark:border-[#2B3B52] bg-slate-900 shadow-xs snap-start text-left hover:scale-[1.02] transition"
                          >
                            {s.media_type === "image" && s.media_url ? (
                              <img
                                src={s.media_url}
                                alt={group.first_name}
                                className="h-full w-full object-cover opacity-90"
                              />
                            ) : s.media_type === "video" && s.media_url ? (
                              <video
                                src={s.media_url}
                                className="h-full w-full object-cover opacity-90"
                                muted
                              />
                            ) : (
                              <div
                                style={{ backgroundColor: s.bg_color || "#1877F2" }}
                                className="h-full w-full flex items-center justify-center p-2 text-center text-[10px] font-bold text-white leading-tight"
                              >
                                {s.caption?.slice(0, 40)}
                              </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                            <div className="absolute top-2 left-2 h-8 w-8 rounded-full p-0.5 bg-[#1877F2]">
                              <img
                                src={group.profile_pic}
                                alt={group.first_name}
                                className="h-full w-full rounded-full object-cover border border-white"
                              />
                            </div>
                            {group.items.length > 1 && (
                              <span className="absolute top-2 right-2 rounded-full bg-[#1877F2] px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
                                {group.items.length}
                              </span>
                            )}
                            <span className="absolute bottom-2 left-2 right-2 text-[11px] font-bold text-white truncate">
                              {isMe ? "Your Story" : `${group.first_name} ${group.last_name}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <CreatePost user={user} setPosts={setPosts} />

                {/* Create Room + Feed Filter Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-none sm:rounded-xl glass-card border-x-0 sm:border-x px-3.5 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab("messages")}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE1E8] dark:border-[#2B3B52] bg-[#F0F2F5] dark:bg-[#1A2742] px-3 py-1.5 text-xs font-bold text-[#202124] dark:text-white hover:bg-[#E4E6EB] dark:hover:bg-[#24344F] transition-colors shrink-0"
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-[#E41E3F]" />
                      Create Room
                    </button>
                    <div className="hidden sm:flex items-center -space-x-1.5 overflow-hidden">
                      {filteredContacts.slice(0, 5).map((p) => (
                        <button
                          key={p.user_id}
                          type="button"
                          onClick={() => openChatWith(p)}
                          title={`Chat with ${p.first_name}`}
                          className="relative h-7 w-7 rounded-full border-2 border-white dark:border-[#131D31] overflow-hidden hover:z-10"
                        >
                          <img src={p.profile_pic} alt={p.first_name} className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="inline-flex rounded-xl bg-[#F0F2F5] dark:bg-[#17223B] border border-[#202124]/20 dark:border-[#24344F] p-0.5 gap-1">
                    <button
                      type="button"
                      onClick={() => setFeedSort("latest")}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        feedSort === "latest"
                          ? "bg-[#1877F2] dark:bg-[#3B82F6] text-white"
                          : "text-[#777777] dark:text-[#CBD5E1] hover:text-[#202124] dark:hover:text-white"
                      }`}
                    >
                      Latest
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedSort("ranked")}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        feedSort === "ranked"
                          ? "bg-[#1877F2] dark:bg-[#3B82F6] text-white"
                          : "text-[#777777] dark:text-[#CBD5E1] hover:text-[#202124] dark:hover:text-white"
                      }`}
                    >
                      Top Ranked
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="rounded-[18px] glass-card p-8 text-center text-xs font-medium text-[#65676B] dark:text-[#9CA3AF]">
                    Loading feed...
                  </div>
                ) : (
                  <CardGroup
                    posts={filteredPosts}
                    user={user}
                    onPostUpdated={handlePostUpdated}
                    onPostDeleted={handlePostDeleted}
                    onMessageUser={openChatWith}
                    onBlockUser={handleBlockUser}
                    onViewProfile={openUserProfile}
                  />
                )}
              </div>

              {/* RIGHT SIDEBAR: Exact Reference Flat Right Rail */}
              {isFeedMode && (
                <div className="hidden xl:block xl:col-span-4 xl:sticky xl:top-[68px] xl:self-start space-y-3 pl-1">
                  {/* Your Pages & Profile Quick Card */}
                  <div className="pb-3 border-b border-[#D1D5DB] dark:border-[#24344F]">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-bold text-[#777777] dark:text-slate-300">
                        Your Profile &amp; Pages
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setViewedProfileUser(null);
                        setActiveTab("profile");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl p-1.5 hover:bg-[#E4E6EB] dark:hover:bg-[#1E2B40] transition-colors text-left"
                    >
                      <img
                        src={user.profile_pic}
                        alt={user.first_name}
                        className="h-8 w-8 rounded-full object-cover border border-[#202124]/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#202124] dark:text-white truncate">
                          {user.first_name} {user.last_name}
                        </div>
                        <div className="text-[11px] text-[#777777] dark:text-slate-400 truncate">
                          View your profile &amp; posts
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Friend Requests Section */}
                  <div className="pb-3 border-b border-[#D1D5DB] dark:border-[#24344F]">
                    <div className="flex items-center justify-between mb-2.5">
                      <h3 className="text-xs font-bold text-[#777777] dark:text-white">
                        Friend requests ({incomingRequests.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("friends")}
                        className="text-xs font-semibold text-[#1877F2] hover:underline"
                      >
                        See all
                      </button>
                    </div>
                    {incomingRequests.length === 0 ? (
                      <p className="text-xs text-[#777777] dark:text-slate-400">No pending requests.</p>
                    ) : (
                      <div className="space-y-3">
                        {incomingRequests.slice(0, 3).map((p) => (
                          <div key={p.user_id} className="flex items-start gap-2.5">
                            <img
                              src={p.profile_pic}
                              alt={p.first_name}
                              className="h-10 w-10 rounded-full object-cover border border-[#202124]/25 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#202124] dark:text-white truncate">
                                {p.first_name} {p.last_name}
                              </div>
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickRespond(p.request_id, "accept", p.first_name)
                                  }
                                  className="flex-1 rounded-lg bg-[#1877F2] py-1.5 text-[11px] font-semibold text-white hover:bg-[#166FE5]"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickRespond(p.request_id, "reject", p.first_name)
                                  }
                                  className="flex-1 rounded-lg fb-btn-secondary py-1.5 text-[11px]"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Birthdays / Suggested People Section */}
                  <div className="pb-3 border-b border-[#D1D5DB] dark:border-[#24344F]">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-bold text-[#777777] dark:text-white">
                        Suggested People
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("friends")}
                        className="text-xs font-semibold text-[#1877F2] hover:underline"
                      >
                        See all
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {suggestedPeople.slice(0, 3).map((p) => (
                        <div
                          key={p.user_id}
                          className="flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => openUserProfile(p)}
                            className="flex items-center gap-2.5 min-w-0 text-left"
                          >
                            <img
                              src={p.profile_pic}
                              alt={p.first_name}
                              className="h-8 w-8 rounded-full object-cover border border-[#202124]/25 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#202124] dark:text-white truncate hover:text-[#1877F2]">
                                {p.first_name} {p.last_name}
                              </div>
                              <div className="text-[11px] text-[#777777] dark:text-slate-400">Suggested for you</div>
                            </div>
                          </button>
                          {p.relation === "sent" ? (
                            <span className="rounded-lg bg-[#E4E6EB] dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-[#777777] dark:text-slate-400">
                              Requested
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickAddFriend(p)}
                              className="rounded-lg bg-[#1877F2] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#166FE5] shrink-0"
                            >
                              Add
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Contacts Section */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-bold text-[#777777] dark:text-white">Contacts</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("messages")}
                        className="text-xs font-semibold text-[#1877F2] hover:underline"
                      >
                        Open Inbox
                      </button>
                    </div>

                    <div className="relative mb-2.5">
                      <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777777] dark:text-slate-400" />
                      <input
                        type="text"
                        value={chatSearch}
                        onChange={(e) => setChatSearch(e.target.value)}
                        placeholder="Search contacts..."
                        className="w-full rounded-full bg-white dark:bg-[#1A2940] border border-[#202124]/40 dark:border-[#2B3B52] py-1.5 pl-8 pr-3 text-xs text-[#202124] dark:text-[#F1F5F9] placeholder-[#777777] dark:placeholder-[#8795A9] focus:outline-none focus:ring-2 focus:ring-[#1877F2]/30"
                      />
                    </div>

                    <div className="space-y-1">
                      {filteredContacts.slice(0, 7).map((p) => (
                        <button
                          key={p.user_id}
                          type="button"
                          onClick={() => openChatWith(p)}
                          className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left hover:bg-[#E4E6EB] dark:hover:bg-[#1E2B40] transition-colors"
                        >
                          <div className="relative shrink-0">
                            <img
                              src={p.profile_pic}
                              alt={p.first_name}
                              className="h-7 w-7 rounded-full object-cover border border-[#202124]/25"
                            />
                            <span
                              className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[#F0F2F5] dark:ring-[#172235] ${
                                isUserOnline(p, onlineUsers) ? "bg-[#31A24C]" : "bg-slate-400 dark:bg-[#64748B]"
                              }`}
                            />
                          </div>
                          <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#202124] dark:text-[#F1F5F9] truncate">
                              {p.first_name} {p.last_name}
                            </span>
                            <span
                              className={`text-[10px] shrink-0 ${
                                isUserOnline(p, onlineUsers)
                                  ? "text-[#31A24C] font-semibold"
                                  : "text-[#777777] dark:text-[#8795A9]"
                              }`}
                            >
                              {formatLastSeen(p, onlineUsers)}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Audio / Video Call Modal */}
      <CallModal
        callState={callState}
        localStream={localStream}
        remoteStream={remoteStream}
        remoteTrackTick={remoteTrackTick}
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        audioOutputMode={audioOutputMode}
        videoUpgradeState={videoUpgradeState}
        facingMode={facingMode}
        onAccept={acceptCall}
        onReject={rejectCall}
        onEnd={endCall}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onChangeAudioOutput={changeAudioOutput}
        onRequestVideoUpgrade={requestVideoUpgrade}
        onAcceptVideoUpgrade={acceptVideoUpgrade}
        onDeclineVideoUpgrade={declineVideoUpgrade}
        onSwitchCamera={switchCamera}
        inCallMessages={inCallMessages}
        onSendInCallMessage={sendInCallMessage}
        friends={people}
        callParticipants={callParticipants}
        onInviteToCall={inviteToCall}
      />

      {/* Create Story Modal */}
      <CreateStoryModal
        isOpen={createStoryOpen}
        friends={people.filter((p) => p.relation === "friends")}
        onClose={() => setCreateStoryOpen(false)}
        onCreated={(newStory) => setStories((prev) => [newStory, ...prev])}
      />

      {/* Story Viewer Modal (Individual per Account) */}
      {viewerUserId !== null && activeViewerStories.length > 0 && (
        <StoryViewerModal
          stories={activeViewerStories}
          initialIndex={0}
          currentUserId={user?.user_id}
          onClose={() => setViewerUserId(null)}
          onDeleted={(storyId) => {
            setStories((prev) => prev.filter((s) => s.id !== storyId));
          }}
          onViewed={() => refreshAllSilently()}
          onReacted={() => refreshAllSilently()}
        />
      )}

      {/* Profile Avatar Crop Modal */}
      <ImageCropModal
        isOpen={Boolean(cropAvatarSrc)}
        imageSrc={cropAvatarSrc}
        mode="avatar"
        onCancel={() => {
          setCropAvatarSrc("");
          if (avatarInputRef.current) avatarInputRef.current.value = "";
        }}
        onCropComplete={(cropped) => {
          setProfileForm((p) => ({ ...p, profile_pic: cropped }));
          setCropAvatarSrc("");
        }}
      />

      {/* Complete / Edit Profile Modal */}
      <EditProfileModal
        isOpen={profileModalOpen}
        user={user}
        form={profileForm}
        setForm={setProfileForm}
        saving={savingProfile}
        avatarInputRef={avatarInputRef}
        onAvatarFileChange={handleAvatarFile}
        onSave={handleSaveProfile}
        onClose={() => setProfileModalOpen(false)}
      />

      <AccountSecurityModal
        isOpen={securityModalOpen}
        user={user}
        onClose={() => setSecurityModalOpen(false)}
      />
    </div>
  );
}
