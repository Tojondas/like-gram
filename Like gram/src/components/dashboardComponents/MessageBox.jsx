import { useEffect, useRef, useState } from "react";
import { getMessagesWith, markMessagesRead, sendMessageTo } from "../../api/socialHandler";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { formatLastSeen, isUserOnline } from "../../lib/presence";
import {
  PaperAirplaneIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  LockClosedIcon,
  ArrowLeftIcon,
  PhoneIcon,
  VideoCameraIcon,
} from "@heroicons/react/24/outline";
import { toast } from "react-toastify";

export default function MessageBox({
  user,
  people,
  selectedPeer,
  onSelectPeer,
  onlineUsers,
  onStartCall,
}) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(selectedPeer));
  const endRef = useRef(null);
  const typingChannelRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const remoteTypingTimeoutRef = useRef(null);

  const friendContacts = people.filter((p) => p.relation === "friends");
  const chatPeople =
    selectedPeer && !friendContacts.some((p) => p.user_id === selectedPeer.user_id)
      ? [selectedPeer, ...friendContacts]
      : friendContacts;
  const activePeer = selectedPeer || chatPeople[0] || null;

  useEffect(() => {
    if (selectedPeer) setMobileShowChat(true);
  }, [selectedPeer?.user_id]);

  useEffect(() => {
    if (!activePeer) return;
    setIsTyping(false);
    loadMessages(activePeer.user_id);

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
              loadMessages(activePeer.user_id);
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
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const loadMessages = async (peerId) => {
    const res = await getMessagesWith(peerId);
    if (res?.status) {
      const list = res.messages || [];
      setMessages(list);
      const hasUnread = list.some(
        (m) => m.sender_id === peerId && m.receiver_id === user?.user_id && !m.read_at
      );
      if (hasUnread) {
        markMessagesRead(peerId);
      }
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activePeer || !text.trim()) return;
    setSending(true);
    const res = await sendMessageTo(activePeer.user_id, text.trim());
    setSending(false);

    if (res?.status && res.message) {
      setMessages((prev) => [...prev, res.message]);
      setText("");
      if (res.botReply) {
        setIsTyping(true);
        setTimeout(() => {
          setIsTyping(false);
          setMessages((prev) => [...prev, res.botReply]);
        }, 650);
      }
    } else {
      toast.error(res?.message || "Failed to send message");
    }
  };

  return (
    <div className="rounded-none sm:rounded-2xl glass-card border-x-0 sm:border-x overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100dvh-145px)] min-h-[460px] md:h-[600px] transition-colors duration-150">
      {/* Left Conversation List */}
      <div
        className={`${
          mobileShowChat ? "hidden md:flex" : "flex"
        } md:col-span-4 flex-col border-b md:border-b-0 md:border-r border-[#E4E6EB] dark:border-white/10 bg-transparent p-3 overflow-hidden`}
      >
        <div className="px-2 py-2 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">Chats</h3>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866FF] dark:text-blue-400">
            <LockClosedIcon className="h-3 w-3" />
            Private
          </span>
        </div>
        <div className="mt-1 space-y-1 flex-1 overflow-y-auto overscroll-contain scroll-smooth pr-1">
          {chatPeople.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500 dark:text-slate-400">
              No friends yet. Add friends to chat privately!
            </p>
          ) : (
            chatPeople.map((p) => {
              const isSelected = activePeer?.user_id === p.user_id;
              return (
                <button
                  key={p.user_id}
                  type="button"
                  onClick={() => {
                    onSelectPeer(p);
                    setMobileShowChat(true);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                    isSelected
                      ? "bg-[#E7F3FF] dark:bg-gradient-to-r dark:from-[#0866FF]/25 dark:to-[#7C3AED]/25 border border-[#0866FF]/30 text-[#0866FF] dark:text-white"
                      : "text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={p.profile_pic}
                      alt={p.first_name}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                    <span
                      className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                        isUserOnline(p, onlineUsers) ? "bg-green-500" : "bg-slate-400"
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate dark:text-white">
                      {p.first_name} {p.last_name}
                    </div>
                    <div
                      className={`text-xs truncate ${
                        isUserOnline(p, onlineUsers)
                          ? "text-green-600 font-medium"
                          : "text-slate-500 dark:text-neutral-400"
                      }`}
                    >
                      {formatLastSeen(p, onlineUsers)}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Chat Thread */}
      <div
        className={`${
          mobileShowChat ? "flex" : "hidden md:flex"
        } md:col-span-8 flex-col justify-between bg-transparent overflow-hidden`}
      >
        {activePeer ? (
          <>
            <div className="flex items-center justify-between border-b border-[#E4E6EB] dark:border-white/10 px-4 sm:px-5 py-3 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  className="md:hidden rounded-lg p-1.5 text-slate-600 hover:bg-blue-50"
                  aria-label="Back to chats"
                >
                  <ArrowLeftIcon className="h-4 w-4" />
                </button>
                <div className="relative">
                  <img
                    src={activePeer.profile_pic}
                    alt={activePeer.first_name}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                  <span
                    className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                      isUserOnline(activePeer, onlineUsers) ? "bg-green-500" : "bg-slate-400"
                    }`}
                  />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {activePeer.first_name} {activePeer.last_name}
                  </h4>
                  <p
                    className={`text-[11px] font-medium ${
                      isUserOnline(activePeer, onlineUsers)
                        ? "text-green-600"
                        : "text-slate-500 dark:text-neutral-400"
                    }`}
                  >
                    {formatLastSeen(activePeer, onlineUsers)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onStartCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, "audio")}
                      title="Voice Call"
                      className="rounded-full bg-[#F0F2F5] dark:bg-neutral-800 p-2 text-[#0866FF] hover:bg-[#E7F3FF] transition-colors"
                    >
                      <PhoneIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, "video")}
                      title="Video Call"
                      className="rounded-full bg-[#F0F2F5] dark:bg-neutral-800 p-2 text-[#0866FF] hover:bg-[#E7F3FF] transition-colors"
                    >
                      <VideoCameraIcon className="h-4 w-4" />
                    </button>
                  </>
                )}
                <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-500 bg-blue-50 dark:bg-neutral-800 dark:text-neutral-300 px-2.5 py-1 rounded-full">
                  <LockClosedIcon className="h-3 w-3 text-blue-600" />
                  Private
                </div>
              </div>
            </div>

            <div className="flex-1 p-4 space-y-2.5 overflow-y-auto overscroll-contain scroll-smooth bg-[#F0F2F5]/60 dark:bg-[#080C18]/60">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ChatBubbleOvalLeftEllipsisIcon className="h-9 w-9 text-blue-300 mb-2" />
                  <p className="text-xs font-medium text-slate-500">
                    Start a private conversation with {activePeer.first_name}
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = m.sender_id === user.user_id;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm leading-snug ${
                          isMine
                            ? "bg-[#0866FF] text-white rounded-br-sm"
                            : "bg-white dark:bg-neutral-900 text-[#111827] dark:text-white border border-[#E4E6EB] dark:border-neutral-800 rounded-bl-sm shadow-xs"
                        }`}
                      >
                        <p>{m.content}</p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                            isMine ? "text-blue-100" : "text-slate-400"
                          }`}
                        >
                          <span>
                            {new Date(m.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isMine && (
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
                    </div>
                  );
                })
              )}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-white border border-blue-100 px-4 py-2 text-xs text-slate-500">
                    {activePeer.first_name} is typing...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-[#E4E6EB] dark:border-slate-800 p-3 bg-white dark:bg-slate-900"
            >
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  const val = e.target.value;
                  setText(val);
                  if (typingChannelRef.current && user?.user_id) {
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
                placeholder={`Message ${activePeer.first_name}...`}
                className="flex-1 rounded-full border border-[#E4E6EB] dark:border-slate-700 bg-[#F0F2F5] dark:bg-slate-800 px-4 py-2 text-sm text-[#1C1E21] dark:text-white placeholder-[#65676B] dark:placeholder-slate-400 focus:border-[#0866FF] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0866FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0756DB] transition-colors disabled:opacity-50"
              >
                <PaperAirplaneIcon className="h-4 w-4" />
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-500">
            Select a person to start chatting.
          </div>
        )}
      </div>
    </div>
  );
}
