import { useEffect, useRef, useState } from "react";
import {
  getMessagesWith,
  markMessagesRead,
  sendMessageTo,
  editMessageCall,
  deleteMessageForMeCall,
  deleteMessageForEveryoneCall,
  deleteConversationForMeCall,
} from "../../api/socialHandler";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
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
  const [editingMsg, setEditingMsg] = useState(null); // { id, content }
  const [activeActionMsgId, setActiveActionMsgId] = useState(null);
  const [hiddenPeerIds, setHiddenPeerIds] = useState([]);

  const messagesContainerRef = useRef(null);
  const typingChannelRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const remoteTypingTimeoutRef = useRef(null);

  const friendContacts = people.filter(
    (p) => p.relation === "friends" && !hiddenPeerIds.includes(p.user_id)
  );
  const chatPeople =
    selectedPeer &&
    !hiddenPeerIds.includes(selectedPeer.user_id) &&
    !friendContacts.some((p) => p.user_id === selectedPeer.user_id)
      ? [selectedPeer, ...friendContacts]
      : friendContacts;
  const activePeer =
    (selectedPeer && !hiddenPeerIds.includes(selectedPeer.user_id) ? selectedPeer : null) ||
    chatPeople[0] ||
    null;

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

  useEffect(() => {
    if (!activePeer) {
      setMessages([]);
      return;
    }
    setIsTyping(false);
    setEditingMsg(null);
    setActiveActionMsgId(null);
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

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activePeer || !text.trim()) return;

    if (editingMsg) {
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
    const res = await sendMessageTo(activePeer.user_id, text.trim());
    setSending(false);

    if (res?.status && res.message) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setText("");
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
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866FF] dark:text-blue-400">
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
                      className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#0F162B] ${
                        isUserOnline(p, onlineUsers) ? "bg-green-500" : "bg-slate-400"
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate dark:text-white">
                      {p.first_name} {p.last_name}
                    </div>
                    <div
                      className={`text-xs truncate ${
                        isUserOnline(p, onlineUsers)
                          ? "text-green-600 dark:text-green-400 font-medium"
                          : "text-slate-500 dark:text-slate-400"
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
        } md:col-span-8 flex-col h-full min-h-0 bg-transparent overflow-hidden`}
      >
        {activePeer ? (
          <>
            {/* Fixed Top Chat Header */}
            <div className="flex items-center justify-between border-b border-[#E4E6EB] dark:border-white/10 px-3 sm:px-5 py-3 shrink-0 bg-white/40 dark:bg-[#0D1326]/60 backdrop-blur-md">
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

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {onStartCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, "audio")}
                      title="Voice Call"
                      className="rounded-full bg-[#F0F2F5] dark:bg-white/10 p-2 text-[#0866FF] dark:text-blue-400 hover:bg-[#E7F3FF] dark:hover:bg-white/20 transition-colors"
                    >
                      <PhoneIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(activePeer, "video")}
                      title="Video Call"
                      className="rounded-full bg-[#F0F2F5] dark:bg-white/10 p-2 text-[#0866FF] dark:text-blue-400 hover:bg-[#E7F3FF] dark:hover:bg-white/20 transition-colors"
                    >
                      <VideoCameraIcon className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleDeleteConversation}
                  title="Delete Chat"
                  className="rounded-full bg-red-50 dark:bg-red-950/30 p-2 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Independently Scrollable Messages Area */}
            <div
              ref={messagesContainerRef}
              className="flex-1 min-h-0 p-3 sm:p-4 space-y-2.5 overflow-y-auto overscroll-contain scroll-smooth bg-[#F0F2F5]/60 dark:bg-[#080C18]/60"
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
                  return (
                    <div
                      key={m.id}
                      className={`group flex flex-col ${isMine ? "items-end" : "items-start"}`}
                    >
                      <div
                        onClick={() =>
                          setActiveActionMsgId((cur) => (cur === m.id ? null : m.id))
                        }
                        className={`relative max-w-[82%] sm:max-w-[75%] rounded-2xl px-3.5 py-2 text-sm leading-snug cursor-pointer transition ${
                          m.deleted_for_everyone
                            ? "bg-slate-200/70 dark:bg-white/5 text-slate-500 dark:text-slate-400 italic border border-slate-300/60 dark:border-white/10"
                            : isMine
                            ? "bg-gradient-to-r from-[#0866FF] to-[#3B82F6] text-white rounded-br-sm shadow-sm"
                            : "bg-white dark:bg-[#141D38] text-[#111827] dark:text-white border border-[#E4E6EB] dark:border-white/10 rounded-bl-sm shadow-xs"
                        }`}
                      >
                        <p className="break-words">
                          {m.deleted_for_everyone ? "🚫 This message was deleted" : m.content}
                        </p>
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

                      {/* Message Edit / Delete Action Bar */}
                      {showMenu && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 rounded-xl bg-white dark:bg-[#141D38] border border-[#E4E6EB] dark:border-white/10 px-2 py-1 shadow-md text-[11px] font-semibold">
                          {isMine && !m.deleted_for_everyone && (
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
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 p-2.5 sm:p-3 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
              >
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
                  className="inline-flex items-center gap-1.5 rounded-full neon-gradient-btn px-4 py-2 text-xs shrink-0 disabled:opacity-50"
                >
                  <PaperAirplaneIcon className="h-4 w-4" />
                  {editingMsg ? "Save" : "Send"}
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-500 dark:text-slate-400">
            Select a friend to start chatting.
          </div>
        )}
      </div>
    </div>
  );
}
