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
import ReelsFeed from "./dashboardComponents/ReelsFeed";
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
} from "../api/socialHandler";
import { getStoriesFeed } from "../api/storyHandler";
import { getReelsFeedCall } from "../api/reelsHandler";
import { DEMO_REELS } from "../data/demoReels";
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
  FilmIcon,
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
    const ctx = sharedAudioCtx || new AudioCtx();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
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
  const [reels, setReels] = useState(DEMO_REELS);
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
  const [savingProfile, setSavingProfile] = useState(false);
  const [cropAvatarSrc, setCropAvatarSrc] = useState("");
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [stories, setStories] = useState([]);
  const [createStoryOpen, setCreateStoryOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem("likegram_notif_sound") !== "off"
  );
  const [notifications, setNotifications] = useState([]);
  const [callState, setCallState] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [facingMode, setFacingMode] = useState("user");
  const pcRef = useRef(null);
  const callChannelRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingOfferRef = useRef(null);
  const pendingIceQueueRef = useRef([]);
  const callStateRef = useRef(null);
  const activeCallIdRef = useRef(null);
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
    toast.info(`${actorName} ${text}`);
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
              text: m.content?.slice(0, 80) || "Sent you a message",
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
        toast.info(`${p.first_name} ${p.last_name} sent you a friend request!`);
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
        toast.info(`New message from ${senderName}`);
        setNotifications((prev) => [
          {
            id: `msg-${m.id}`,
            actor: senderName,
            text: m.content?.slice(0, 80) || "Sent you a message",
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
      refreshReelsOnly();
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
  const reelsSyncRef = useRef({ inFlight: false, pending: false });

  const normalizeDbReel = (r) => ({
    ...r,
    views_count: r.views || 0,
    likesCount: r.likes || 0,
    isLiked: Boolean(r.liked_by_me),
    isSaved: Boolean(r.saved_by_me),
    isFollowingCreator: Boolean(r.is_following),
    comments: r.comments_list || [],
    author: {
      user_id: r.user_id,
      first_name: r.first_name || "Creator",
      last_name: r.last_name || "",
      profile_pic: r.profile_pic || "",
    },
  });

  const refreshReelsOnly = async () => {
    if (!isSupabaseConfigured) return;
    if (reelsSyncRef.current.inFlight) {
      reelsSyncRef.current.pending = true;
      return;
    }
    reelsSyncRef.current.inFlight = true;
    try {
      const res = await getReelsFeedCall(20, 0);
      if (res?.status === true && Array.isArray(res.reels)) {
        const dbReels = res.reels.map(normalizeDbReel);
        setReels([...dbReels, ...DEMO_REELS]);
      }
    } catch {
      // Keep DEMO_REELS if reels table is not yet created
    } finally {
      reelsSyncRef.current.inFlight = false;
      if (reelsSyncRef.current.pending) {
        reelsSyncRef.current.pending = false;
        refreshReelsOnly();
      }
    }
  };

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
          if (payload.callId && activeCallIdRef.current !== payload.callId) {
            pendingIceQueueRef.current = [];
            activeCallIdRef.current = payload.callId;
          }
          pendingOfferRef.current = payload;
          setCallState({
            status: "incoming",
            callId: payload.callId,
            peerId: knownCaller?.user_id || payload.from,
            peerName: knownCaller
              ? `${knownCaller.first_name} ${knownCaller.last_name}`.trim()
              : payload.fromName || "LikeGram User",
            peerAvatar: knownCaller?.profile_pic || payload.fromAvatar || "",
            callType: payload.callType === "voice" ? "voice" : "video",
          });
        })
        .on("broadcast", { event: "call-answer" }, async ({ payload }) => {
          if (!payload || payload.to !== user.user_id) return;
          if (
            !callStateRef.current ||
            payload.from !== callStateRef.current.peerId ||
            (payload.callId && activeCallIdRef.current && payload.callId !== activeCallIdRef.current)
          ) {
            return;
          }
          if (pcRef.current && payload.answer) {
            try {
              await pcRef.current.setRemoteDescription(
                new RTCSessionDescription(payload.answer)
              );
              await flushPendingIce(pcRef.current);
              setCallState((prev) =>
                prev && prev.status !== "connected"
                  ? { ...prev, status: "connecting" }
                  : prev
              );
            } catch {
              toast.error("SDP negotiation failed while connecting call");
              cleanupCall();
            }
          }
        })
        .on("broadcast", { event: "call-ice" }, async ({ payload }) => {
          if (!payload || payload.to !== user.user_id || !payload.candidate) return;
          if (
            (callStateRef.current && payload.from !== callStateRef.current.peerId) ||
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
              const actor = peopleRef.current.find((p) => p.user_id === n.actor_id);
              const actorName = actor ? `${actor.first_name} ${actor.last_name}` : "Someone";
              toast.info(`${actorName} ${n.message}`);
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

  const sendCallSignal = async (targetUserId, event, payload) => {
    if (!isSupabaseConfigured || !supabase || !targetUserId) return;
    try {
      const targetChannel = supabase.channel(`likegram-calls-${targetUserId}`);
      await targetChannel.send({ type: "broadcast", event, payload });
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

  const fetchIceServers = async () => {
    const fallbackStun = [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
    ];
    try {
      const headers = {};
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }
      }
      const res = await fetch("/api/turn-credentials", {
        cache: "no-store",
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
          return data.iceServers;
        }
      }
    } catch {
      // Fallback to STUN servers if serverless endpoint is unavailable
    }
    return fallbackStun;
  };

  const cleanupCall = () => {
    stopCallStatsMonitor();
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
    const lastPeerId = callStateRef.current?.peerId;
    if (isSupabaseConfigured && supabase && lastPeerId && lastPeerId !== user?.user_id) {
      const outbound = supabase
        .getChannels()
        .find((ch) => ch.topic === `realtime:likegram-calls-${lastPeerId}`);
      if (outbound) {
        supabase.removeChannel(outbound).catch(() => {});
      }
    }
    activeCallIdRef.current = null;
    pendingOfferRef.current = null;
    pendingIceQueueRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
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
      iceServers,
    });
    const combinedRemoteStream = new MediaStream();
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendCallSignal(peerId, "call-ice", {
          from: user.user_id,
          to: peerId,
          callId,
          candidate: event.candidate,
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
        setCallState((prev) =>
          prev && prev.status !== "connected" ? { ...prev, status: "connected" } : prev
        );
      } else if (iceState === "disconnected") {
        setCallState((prev) =>
          prev && prev.status === "connected" ? { ...prev, status: "reconnecting" } : prev
        );
        if (typeof pc.restartIce === "function") {
          pc.restartIce();
        }
      } else if (iceState === "failed" || connState === "failed") {
        setCallState((prev) => (prev ? { ...prev, status: "failed" } : prev));
        toast.error("Call connection failed (network/NAT blocked).");
        setTimeout(() => cleanupCall(), 1500);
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
      setRemoteStream(new MediaStream(combinedRemoteStream.getTracks()));
    };
    pcRef.current = pc;
    startCallStatsMonitor(pc);
    return pc;
  };

  const startCall = async (peer, callType = "video") => {
    if (!isSupabaseConfigured || !callChannelRef.current) {
      toast.error("Live calling requires Supabase connection");
      return;
    }
    const callId = `${user.user_id}-${Date.now()}`;
    activeCallIdRef.current = callId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: callType === "video" ? { facingMode: "user" } : false,
      });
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
      setIsSpeakerOn(true);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setCallState({
        status: "calling",
        callId,
        peerId: peer.user_id,
        peerName: `${peer.first_name} ${peer.last_name}`,
        peerAvatar: peer.profile_pic,
        callType,
      });

      const iceServers = await fetchIceServers();
      const pc = createPeerConnection(peer.user_id, iceServers, callId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await sendCallSignal(peer.user_id, "call-offer", {
        callId,
        from: user.user_id,
        fromName: `${user.first_name} ${user.last_name}`,
        fromAvatar: user.profile_pic,
        to: peer.user_id,
        callType,
        offer,
      });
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
    activeCallIdRef.current = callId;
    setCallState((prev) =>
      prev && prev.status === "incoming" ? { ...prev, status: "connecting" } : prev
    );
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: offerPayload.callType === "video" ? { facingMode: "user" } : false,
      });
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
      setIsSpeakerOn(true);
      localStreamRef.current = stream;
      setLocalStream(stream);

      const iceServers = await fetchIceServers();
      const pc = createPeerConnection(offerPayload.from, iceServers, callId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      await pc.setRemoteDescription(new RTCSessionDescription(offerPayload.offer));
      await flushPendingIce(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await sendCallSignal(offerPayload.from, "call-answer", {
        callId,
        from: user.user_id,
        to: offerPayload.from,
        answer,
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

  const toggleSpeaker = () => {
    setIsSpeakerOn((prev) => !prev);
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
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be under 8MB");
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

    if (user && uid === user.user_id) {
      const nextUser = { ...user, ...updated };
      setUser(nextUser);
      try {
        localStorage.setItem("user_token", JSON.stringify(nextUser));
      } catch {
        // Ignore storage quota errors
      }
    }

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
      const upRes = await uploadProfileMediaCall(avatarDataUrl, "avatar", user.profile_pic);
      if (!upRes?.status) {
        toast.error(upRes?.message || "Failed to upload profile photo");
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
      const upRes = await uploadProfileMediaCall(coverDataUrl, "cover", user.cover_pic);
      if (!upRes?.status) {
        toast.error(upRes?.message || "Failed to upload cover photo");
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
    { id: "reels", label: "Reels", icon: FilmIcon },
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
    <div className="flat-dashboard min-h-screen overflow-x-hidden bg-[#E6F0FF] dark:bg-transparent text-[#0F172A] dark:text-slate-100 transition-colors duration-150">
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
        onCreatePostClick={() => {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
      <ToastContainer position="top-right" stacked limit={3} />

      <div className="mx-auto max-w-[1380px] px-0 sm:px-5 py-2 sm:py-5 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5">
        {/* LEFT SIDEBAR (Desktop only — Mobile uses Facebook-style Hamburger Menu + full-width Feed) */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4">
          {/* User Profile Hero Card */}
          <div className="rounded-2xl glass-card overflow-hidden">
            <div className="h-14 w-full bg-[#0866FF]" />
            <div className="p-4 -mt-7">
              <div className="flex items-end gap-3">
                <div className="relative shrink-0 story-ring p-0.5 rounded-full">
                  <img
                    src={user.profile_pic}
                    alt={user.first_name}
                    className="h-12 w-12 rounded-full object-cover border-2 border-white dark:border-[#0F162B]"
                  />
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-[#31A24C] ring-2 ring-white dark:ring-[#0F162B]" />
                </div>
                <div className="min-w-0 pb-0.5">
                  <h2 className="text-sm font-extrabold text-[#1C1E21] dark:text-white truncate">
                    {user.first_name} {user.last_name}
                  </h2>
                  <p className="text-xs text-[#65676B] dark:text-slate-400 truncate">
                    {user.email || user.phone}
                  </p>
                </div>
              </div>

              {user.bio && (
                <p className="mt-2.5 text-xs text-[#65676B] dark:text-slate-300 leading-relaxed">{user.bio}</p>
              )}

              <div className="mt-3.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewedProfileUser(null);
                    setActiveTab("profile");
                  }}
                  className="flex-1 rounded-xl neon-gradient-btn py-2 text-xs"
                >
                  View Profile →
                </button>
                <button
                  type="button"
                  onClick={openProfileEditor}
                  className="rounded-xl bg-[#E4E6EB] dark:bg-white/10 px-3 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-[#D8DADF] dark:hover:bg-white/20 transition-colors"
                  title="Edit Profile"
                >
                  <PencilSquareIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Left Navigation Menu */}
          <nav className="rounded-2xl glass-card p-2 space-y-1">
            {sidebarMenu.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[15px] font-bold transition-all duration-150 ${
                    isActive
                      ? "bg-[#0866FF] text-white shadow-none"
                      : "text-[#111827] dark:text-slate-200 hover:bg-[#F0F2F5] dark:hover:bg-white/5"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive ? "bg-white text-[#0866FF]" : "bg-[#E41E3F] text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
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
              reels={reels}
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
          ) : activeTab === "reels" ? (
            <ReelsFeed
              reels={reels}
              setReels={setReels}
              currentUser={user}
              demoMode={true}
              onViewProfile={(userId) => {
                const target = people.find((p) => p.user_id === userId);
                if (target) openUserProfile(target);
                else if (userId === user.user_id) {
                  setViewedProfileUser(null);
                  setActiveTab("profile");
                }
              }}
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

                <CreatePost user={user} setPosts={setPosts} />

                {/* Horizontally Scrollable 24-Hour Stories Strip (All Users) */}
                {isFeedMode && (
                  <div className="glass-card w-full sm:w-fit max-w-full border-x-0 sm:border-x rounded-none sm:rounded-2xl px-3 py-3.5">
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 snap-x">
                      {/* Create Your Story Card */}
                      <button
                        type="button"
                        onClick={() => setCreateStoryOpen(true)}
                        className="relative shrink-0 w-24 h-36 rounded-xl overflow-hidden border border-[#E4E6EB] dark:border-neutral-800 bg-[#F0F2F5] dark:bg-neutral-900 snap-start text-left hover:opacity-95 transition"
                      >
                        <img
                          src={user.profile_pic}
                          alt={user.first_name}
                          className="h-24 w-full object-cover"
                        />
                        <div className="absolute top-[84px] left-1/2 -translate-x-1/2 h-7 w-7 rounded-full bg-[#0866FF] text-white border-2 border-white dark:border-neutral-900 flex items-center justify-center text-base font-bold">
                          +
                        </div>
                        <div className="pt-3 px-1.5 text-center text-[11px] font-bold text-[#111827] dark:text-white truncate">
                          Create Story
                        </div>
                      </button>

                      {/* Active Stories */}
                      {stories.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setViewerIndex(idx)}
                          className="relative shrink-0 w-24 h-36 rounded-xl overflow-hidden border border-[#E4E6EB] dark:border-neutral-800 bg-slate-900 snap-start text-left hover:scale-[1.02] transition"
                        >
                          {s.media_type === "image" && s.media_url ? (
                            <img
                              src={s.media_url}
                              alt={s.first_name}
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
                              style={{ backgroundColor: s.bg_color || "#0866FF" }}
                              className="h-full w-full flex items-center justify-center p-2 text-center text-[10px] font-bold text-white leading-tight"
                            >
                              {s.caption?.slice(0, 40)}
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                          <div className="absolute top-2 left-2 h-8 w-8 rounded-full p-0.5 bg-[#0866FF]">
                            <img
                              src={s.profile_pic}
                              alt={s.first_name}
                              className="h-full w-full rounded-full object-cover border border-white"
                            />
                          </div>
                          <span className="absolute bottom-2 left-2 right-2 text-[11px] font-bold text-white truncate">
                            {s.first_name} {s.last_name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[#65676B] dark:text-[#9CA3AF]">
                    {filteredPosts.length} posts
                  </span>
                  <div className="inline-flex rounded-lg bg-white dark:bg-[#111111] border border-[#E4E6EB] dark:border-[#262626] p-0.5">
                    <button
                      type="button"
                      onClick={() => setFeedSort("latest")}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        feedSort === "latest"
                          ? "bg-[#0866FF] text-white"
                          : "text-[#65676B] dark:text-[#D1D5DB]"
                      }`}
                    >
                      Latest
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedSort("ranked")}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        feedSort === "ranked"
                          ? "bg-[#0866FF] text-white"
                          : "text-[#65676B] dark:text-[#D1D5DB]"
                      }`}
                    >
                      Top Ranked
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="rounded-xl border border-[#E4E6EB] dark:border-[#262626] bg-white dark:bg-[#111111] p-8 text-center text-xs font-medium text-[#65676B] dark:text-[#9CA3AF] shadow-xs">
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

              {/* RIGHT SIDEBAR: Friend Requests + Suggested People + Quick Chats */}
              {isFeedMode && (
                <div className="hidden xl:block xl:col-span-4 space-y-4">
                  {/* Friend Requests Card */}
                  <div className="rounded-2xl glass-card p-4">
                    <div className="flex items-center justify-between mb-3">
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
                    {incomingRequests.length === 0 ? (
                      <p className="text-xs text-[#65676B] dark:text-slate-400">No pending requests.</p>
                    ) : (
                      <div className="space-y-3">
                        {incomingRequests.slice(0, 3).map((p) => (
                          <div key={p.user_id} className="flex items-start gap-2.5">
                            <img
                              src={p.profile_pic}
                              alt={p.first_name}
                              className="h-10 w-10 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#1C1E21] dark:text-white truncate">
                                {p.first_name} {p.last_name}
                              </div>
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickRespond(p.request_id, "accept", p.first_name)
                                  }
                                  className="flex-1 rounded-lg bg-[#0866FF] py-1.5 text-[11px] font-semibold text-white hover:bg-[#0756DB]"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickRespond(p.request_id, "reject", p.first_name)
                                  }
                                  className="flex-1 rounded-lg bg-[#E4E6EB] dark:bg-slate-800 py-1.5 text-[11px] font-semibold text-[#1C1E21] dark:text-slate-200 hover:bg-[#D8DADF] dark:hover:bg-slate-700"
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

                  {/* Suggested People Card */}
                  <div className="rounded-2xl glass-card p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold text-[#1C1E21] dark:text-white">
                        Suggested People
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("friends")}
                        className="text-xs font-semibold text-[#0866FF] hover:underline"
                      >
                        See All →
                      </button>
                    </div>
                    <div className="space-y-3">
                      {suggestedPeople.slice(0, 4).map((p) => (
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
                              className="h-9 w-9 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#1C1E21] dark:text-white truncate hover:text-[#0866FF]">
                                {p.first_name} {p.last_name}
                              </div>
                              <div className="text-[11px] text-[#65676B] dark:text-slate-400">Active now</div>
                            </div>
                          </button>
                          {p.relation === "sent" ? (
                            <span className="rounded-lg bg-[#F0F2F5] dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-[#65676B] dark:text-slate-400">
                              Requested
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickAddFriend(p)}
                              className="rounded-lg bg-[#0866FF] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0756DB] shrink-0"
                            >
                              Add Friend
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick Messages Card */}
                  <div className="rounded-2xl glass-card p-4">
                    <div className="flex items-center justify-between mb-2.5">
                      <h3 className="text-xs font-bold text-[#1C1E21] dark:text-white">Messages</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("messages")}
                        className="text-xs font-semibold text-[#0866FF] hover:underline"
                      >
                        Open Inbox
                      </button>
                    </div>

                    <div className="relative mb-3">
                      <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#65676B] dark:text-slate-400" />
                      <input
                        type="text"
                        value={chatSearch}
                        onChange={(e) => setChatSearch(e.target.value)}
                        placeholder="Search messages..."
                        className="w-full rounded-full bg-[#F0F2F5] dark:bg-[#1A1A1A] border border-transparent dark:border-[#2A2A2A] py-1.5 pl-8 pr-3 text-xs text-[#111827] dark:text-white placeholder-[#65676B] dark:placeholder-[#9CA3AF] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      {filteredContacts.slice(0, 5).map((p) => (
                        <button
                          key={p.user_id}
                          type="button"
                          onClick={() => openChatWith(p)}
                          className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-[#F0F2F5] dark:hover:bg-slate-800 transition-colors"
                        >
                          <div className="relative shrink-0">
                            <img
                              src={p.profile_pic}
                              alt={p.first_name}
                              className="h-8 w-8 rounded-full object-cover"
                            />
                            <span
                              className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                                isUserOnline(p, onlineUsers) ? "bg-[#31A24C]" : "bg-slate-400"
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#1C1E21] dark:text-white truncate">
                              {p.first_name} {p.last_name}
                            </div>
                            <div
                              className={`text-[11px] ${
                                isUserOnline(p, onlineUsers)
                                  ? "text-[#31A24C]"
                                  : "text-[#65676B] dark:text-neutral-400"
                              }`}
                            >
                              {formatLastSeen(p, onlineUsers)}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab("messages")}
                      className="mt-3 w-full rounded-lg bg-[#E7F3FF] dark:bg-[#1E293B] py-2 text-xs font-semibold text-[#0866FF] dark:text-[#60A5FA] hover:bg-[#DBEAFE] dark:hover:bg-[#334155] transition-colors"
                    >
                      View All Messages →
                    </button>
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
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        isSpeakerOn={isSpeakerOn}
        facingMode={facingMode}
        onAccept={acceptCall}
        onReject={rejectCall}
        onEnd={endCall}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onToggleSpeaker={toggleSpeaker}
        onSwitchCamera={switchCamera}
      />

      {/* Create Story Modal */}
      <CreateStoryModal
        isOpen={createStoryOpen}
        friends={people.filter((p) => p.relation === "friends")}
        onClose={() => setCreateStoryOpen(false)}
        onCreated={(newStory) => setStories((prev) => [newStory, ...prev])}
      />

      {/* Story Viewer Modal */}
      {viewerIndex !== null && (
        <StoryViewerModal
          stories={stories}
          initialIndex={viewerIndex}
          currentUserId={user?.user_id}
          onClose={() => setViewerIndex(null)}
          onDeleted={(storyId) =>
            setStories((prev) => prev.filter((s) => s.id !== storyId))
          }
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
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl glass-card p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#1C1E21] dark:text-white">
                  Edit Your Profile
                </h3>
                <p className="text-xs text-[#65676B] dark:text-slate-400">
                  Update your photo, bio, and personal details
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="rounded-lg p-1 text-[#65676B] dark:text-slate-400 hover:bg-[#F0F2F5] dark:hover:bg-white/10"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="flex items-center gap-4">
                <img
                  src={profileForm.profile_pic || user.profile_pic}
                  alt="Avatar"
                  className="h-14 w-14 rounded-full object-cover border border-[#E4E6EB]"
                />
                <div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E7F3FF] px-4 py-1.5 text-xs font-semibold text-[#0866FF] hover:bg-[#DBEAFE]"
                  >
                    <CameraIcon className="h-4 w-4" />
                    Upload Photo
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={profileForm.first_name}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, first_name: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={profileForm.last_name}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, last_name: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={profileForm.dob}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, dob: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    Work / College
                  </label>
                  <input
                    type="text"
                    value={profileForm.work}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, work: e.target.value }))
                    }
                    placeholder="e.g. Student or Developer"
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    Lives In
                  </label>
                  <input
                    type="text"
                    value={profileForm.location}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="Current city"
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    Hometown
                  </label>
                  <input
                    type="text"
                    value={profileForm.hometown}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, hometown: e.target.value }))
                    }
                    placeholder="Hometown"
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                    Interests (comma separated)
                  </label>
                  <input
                    type="text"
                    value={profileForm.interests}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, interests: e.target.value }))
                    }
                    placeholder="Technology, Music, Travel"
                    className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1E21] mb-1">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, bio: e.target.value }))
                  }
                  placeholder="Tell people a little about yourself..."
                  className="w-full rounded-lg border border-[#E4E6EB] bg-[#F0F2F5] px-3 py-2 text-sm text-[#1C1E21] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="rounded-lg bg-[#E4E6EB] px-4 py-2 text-xs font-semibold text-[#1C1E21] hover:bg-[#D8DADF]"
                >
                  Later
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-lg bg-[#0866FF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0756DB] disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
