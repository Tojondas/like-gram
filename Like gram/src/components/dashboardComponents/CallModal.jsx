import { useEffect, useRef, useState } from "react";
import {
  PhoneIcon,
  PhoneXMarkIcon,
  VideoCameraIcon,
  VideoCameraSlashIcon,
  MicrophoneIcon,
  SpeakerWaveIcon,
  DevicePhoneMobileIcon,
  ArrowPathRoundedSquareIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  UserPlusIcon,
  PaperAirplaneIcon,
  XMarkIcon,
} from "@heroicons/react/24/solid";

function BluetoothHeadsetIcon({ className = "h-4 w-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m7 7 10 10-5 5V2l5 5L7 17" />
    </svg>
  );
}

const AUDIO_OUTPUT_OPTIONS = [
  { id: "earpiece", label: "Earpiece", Icon: DevicePhoneMobileIcon },
  { id: "speaker", label: "Speaker", Icon: SpeakerWaveIcon },
  { id: "bluetooth", label: "Bluetooth", Icon: BluetoothHeadsetIcon },
];

function startRingtone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return () => {};
    const ctx = new AudioCtx();

    const playBurst = () => {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      [0, 0.25].forEach((offset) => {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = "sine";
        osc2.type = "sine";
        osc1.frequency.setValueAtTime(523.25, now + offset);
        osc2.frequency.setValueAtTime(659.25, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.2);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start(now + offset);
        osc2.start(now + offset);
        osc1.stop(now + offset + 0.21);
        osc2.stop(now + offset + 0.21);
      });
    };

    playBurst();
    const id = setInterval(playBurst, 1600);
    return () => {
      clearInterval(id);
      ctx.close().catch(() => {});
    };
  } catch {
    return () => {};
  }
}

export default function CallModal({
  callState,
  localStream,
  remoteStream,
  remoteTrackTick = 0,
  isMuted,
  isCameraOff,
  audioOutputMode = "speaker",
  videoUpgradeState = null,
  facingMode,
  onAccept,
  onReject,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onChangeAudioOutput,
  onRequestVideoUpgrade,
  onAcceptVideoUpgrade,
  onDeclineVideoUpgrade,
  onSwitchCamera,
  inCallMessages = [],
  onSendInCallMessage,
  friends = [],
  callParticipants = [],
  onInviteToCall,
}) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const [seconds, setSeconds] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [outputDevices, setOutputDevices] = useState([]);
  const [audioOutputHint, setAudioOutputHint] = useState("");
  const [showInCallChat, setShowInCallChat] = useState(false);
  const [inCallDraft, setInCallDraft] = useState("");
  const [showInviteModal, setShowInviteModal] = useState(false);

  const isVideo = callState?.callType === "video";

  // Refresh available audiooutput devices while a call is active
  useEffect(() => {
    if (!callState || !navigator.mediaDevices?.enumerateDevices) return;
    let active = true;
    const refreshDevices = async () => {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        if (!active) return;
        setOutputDevices(list.filter((d) => d.kind === "audiooutput"));
      } catch {
        // Ignore device enumeration errors
      }
    };
    refreshDevices();
    navigator.mediaDevices.addEventListener?.("devicechange", refreshDevices);
    return () => {
      active = false;
      navigator.mediaDevices.removeEventListener?.("devicechange", refreshDevices);
    };
  }, [callState?.callId]);

  useEffect(() => {
    const v = localVideoRef.current;
    if (!v) return;
    if (localStream) {
      if (v.srcObject !== localStream) v.srcObject = localStream;
      v.play().catch(() => {});
    } else {
      v.srcObject = null;
    }
  }, [localStream, callState?.status, isCameraOff]);

  useEffect(() => {
    const el = isVideo ? remoteVideoRef.current : remoteAudioRef.current;
    if (!el) return;
    if (!remoteStream) {
      el.srcObject = null;
      return;
    }

    if (el.srcObject !== remoteStream) {
      el.srcObject = remoteStream;
    }
    el.muted = false;
    el.volume = audioOutputMode === "earpiece" ? 0.45 : audioOutputMode === "bluetooth" ? 0.9 : 1.0;

    // Route hardware audio output via setSinkId when supported by browser
    if (typeof el.setSinkId === "function" && outputDevices.length > 0) {
      let targetDevice = null;
      if (audioOutputMode === "bluetooth") {
        targetDevice = outputDevices.find((d) =>
          /bluetooth|headset|headphone|earbud|airpod|buds|wireless|hands-free/i.test(d.label || "")
        );
        setAudioOutputHint(
          targetDevice ? "" : "No Bluetooth/headset detected — using default output"
        );
      } else if (audioOutputMode === "speaker") {
        targetDevice =
          outputDevices.find((d) => /speaker|loudspeaker/i.test(d.label || "")) ||
          outputDevices.find((d) => d.deviceId === "default") ||
          outputDevices[0];
        setAudioOutputHint("");
      } else {
        targetDevice =
          outputDevices.find((d) =>
            /earpiece|receiver|handset|communications/i.test(d.label || "")
          ) || outputDevices.find((d) => d.deviceId === "communications");
        setAudioOutputHint("");
      }
      if (targetDevice?.deviceId) {
        el.setSinkId(targetDevice.deviceId).catch(() => {});
      }
    } else {
      setAudioOutputHint("");
    }

    el.play()
      .then(() => setAudioBlocked(false))
      .catch(() => {
        // On mobile browsers where unmuted video autoplay is blocked, play muted so remote video
        // still renders immediately while prompting the user with "Tap to Enable Audio".
        if (isVideo) {
          el.muted = true;
          el.play().catch(() => {});
        }
        setAudioBlocked(true);
      });
  }, [remoteStream, remoteTrackTick, callState?.status, isVideo, audioOutputMode, outputDevices]);

  useEffect(() => {
    if (callState) return;
    [localVideoRef.current, remoteVideoRef.current, remoteAudioRef.current].forEach((el) => {
      if (el) el.srcObject = null;
    });
    setAudioBlocked(false);
  }, [callState]);

  const handleManualAudioUnlock = () => {
    const el = isVideo ? remoteVideoRef.current : remoteAudioRef.current;
    if (!el) return;
    el.volume = audioOutputMode === "earpiece" ? 0.45 : audioOutputMode === "bluetooth" ? 0.9 : 1.0;
    el.muted = false;
    el.play()
      .then(() => setAudioBlocked(false))
      .catch(() => {});
  };

  // Play ringtone on incoming call
  useEffect(() => {
    if (callState?.status !== "incoming") return;
    const stopRingtone = startRingtone();
    return () => stopRingtone();
  }, [callState?.status]);

  useEffect(() => {
    if (callState?.status !== "connected") {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [callState?.status]);

  if (!callState) return null;

  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#0D1326] text-white shadow-2xl">
        {/* Audio element ONLY for voice calls (never display:none so browsers do not suspend playback) */}
        {!isVideo && (
          <audio
            ref={remoteAudioRef}
            autoPlay
            playsInline
            className="h-0 w-0 opacity-0 pointer-events-none"
          />
        )}

        {/* Video area */}
        {isVideo &&
        (callState.status === "connected" ||
          callState.status === "connecting" ||
          callState.status === "reconnecting" ||
          callState.status === "failed" ||
          callState.status === "calling") ? (
          <div className="relative h-[62dvh] sm:h-96 w-full bg-black overflow-hidden">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`h-full w-full object-cover ${
                (callState.status === "connected" || callState.status === "reconnecting") &&
                remoteStream
                  ? "opacity-100"
                  : "opacity-0 pointer-events-none"
              }`}
            />
            {!(
              (callState.status === "connected" || callState.status === "reconnecting") &&
              remoteStream
            ) && (
              <div className="absolute inset-0 flex h-full w-full flex-col items-center justify-center bg-[#080C18]">
                <img
                  src={
                    callState.peerAvatar ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      callState.peerName || "User"
                    )}&background=0866ff&color=fff&bold=true&size=128`
                  }
                  alt={callState.peerName}
                  className="h-20 w-20 rounded-full object-cover ring-4 ring-[#0866FF]/50 animate-pulse"
                />
                <p className="mt-3 text-sm font-bold text-white">{callState.peerName}</p>
                <p className="text-xs text-slate-300">
                  {callState.status === "connecting"
                    ? "Connecting..."
                    : callState.status === "reconnecting"
                    ? "Reconnecting..."
                    : callState.status === "failed"
                    ? "Connection Failed"
                    : callState.status === "connected"
                    ? "Connecting video..."
                    : "Ringing..."}
                </p>
              </div>
            )}

            {/* Floating self-view (your face or Camera Off placeholder) */}
            {localStream && (
              isCameraOff ? (
                <div className="absolute bottom-3 right-3 h-28 w-20 sm:h-32 sm:w-24 rounded-2xl border-2 border-white/40 bg-slate-900/90 flex flex-col items-center justify-center text-center p-2 shadow-xl">
                  <VideoCameraSlashIcon className="h-6 w-6 text-slate-400" />
                  <span className="mt-1 text-[10px] font-semibold text-slate-300">Camera Off</span>
                </div>
              ) : (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`absolute bottom-3 right-3 h-28 w-20 sm:h-32 sm:w-24 rounded-2xl border-2 border-white/60 bg-slate-800 object-cover shadow-xl ${
                    facingMode === "user" ? "-scale-x-100" : ""
                  }`}
                />
              )
            )}

            <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
              <div className="rounded-full bg-black/60 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
                {callState.peerName} ·{" "}
                {callState.status === "connected"
                  ? `${mins}:${secs}`
                  : callState.status === "reconnecting"
                  ? "Reconnecting..."
                  : callState.status === "connecting"
                  ? "Connecting..."
                  : callState.status === "failed"
                  ? "Failed"
                  : "Calling..."}
              </div>
              {callParticipants.length > 0 && (
                <div className="rounded-full bg-[#10B981]/85 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                  +{callParticipants.length} in Group Call
                </div>
              )}
            </div>
            {audioBlocked && (
              <button
                type="button"
                onClick={handleManualAudioUnlock}
                className="absolute bottom-3 left-3 z-20 rounded-full bg-[#0866FF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0756DB]"
              >
                Tap to Enable Audio
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="relative">
              <img
                src={
                  callState.peerAvatar ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    callState.peerName || "User"
                  )}&background=0866ff&color=fff&bold=true&size=128`
                }
                alt={callState.peerName}
                className="h-24 w-24 rounded-full object-cover ring-4 ring-[#0866FF]/60"
              />
              {callState.status !== "connected" && (
                <span className="absolute inset-0 animate-ping rounded-full border-2 border-[#0866FF]/50" />
              )}
            </div>
            <h3 className="mt-4 text-lg font-bold">{callState.peerName}</h3>
            <p className="mt-1 text-xs text-slate-300">
              {callState.status === "incoming"
                ? `Ringing · Incoming ${isVideo ? "Video" : "Voice"} Call...`
                : callState.status === "calling"
                ? `Calling (${isVideo ? "Video" : "Voice"})...`
                : callState.status === "connecting"
                ? "Connecting..."
                : callState.status === "reconnecting"
                ? "Reconnecting..."
                : callState.status === "failed"
                ? "Failed"
                : `Connected · ${mins}:${secs}`}
            </p>
            {callState.relayInfo && callState.status !== "connected" && (
              <p className="mt-1 text-[10px] font-semibold text-slate-400">
                {callState.relayInfo}
              </p>
            )}
            {audioBlocked && (
              <button
                type="button"
                onClick={handleManualAudioUnlock}
                className="mt-3 rounded-full bg-[#0866FF] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0756DB]"
              >
                Tap to Enable Audio
              </button>
            )}
            {videoUpgradeState === "requesting" && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0866FF]/20 border border-[#0866FF]/40 px-4 py-1.5 text-xs font-semibold text-blue-200">
                <VideoCameraIcon className="h-4 w-4 animate-pulse" />
                Waiting for {callState.peerName} to accept video...
              </div>
            )}
            {videoUpgradeState === "incoming" && (
              <div className="mt-4 w-full max-w-xs rounded-2xl border border-[#0866FF]/40 bg-[#131D31] p-3.5 text-center space-y-2.5">
                <p className="text-xs font-semibold text-white">
                  {callState.peerName} wants to switch to a Video Call
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onDeclineVideoUpgrade}
                    className="flex-1 rounded-full bg-slate-700 py-1.5 text-xs font-semibold text-white hover:bg-slate-600 transition"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={onAcceptVideoUpgrade}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-green-600 py-1.5 text-xs font-semibold text-white hover:bg-green-700 transition"
                  >
                    <VideoCameraIcon className="h-3.5 w-3.5" />
                    Accept Video
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Audio Output Selector (Earpiece / Speaker / Bluetooth) during active or outgoing calls */}
        {callState.status !== "incoming" && (
          <div className="bg-[#090E1C] border-t border-white/10 px-4 pt-3 pb-1">
            <div className="mx-auto grid max-w-xs grid-cols-3 gap-1.5 rounded-2xl bg-white/5 p-1">
              {AUDIO_OUTPUT_OPTIONS.map(({ id, label, Icon }) => {
                const active = audioOutputMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeAudioOutput?.(id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-[11px] font-semibold transition ${
                      active
                        ? "bg-[#0866FF] text-white"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
            {audioOutputHint && (
              <p className="mt-1.5 text-center text-[10px] text-amber-300/90">
                {audioOutputHint}
              </p>
            )}
          </div>
        )}

        {/* Touch-Friendly Call Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 bg-[#060913] px-4 py-4 sm:py-5">
          {callState.status === "incoming" ? (
            <>
              <button
                type="button"
                onClick={onReject}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors shadow-lg"
                title="Decline"
              >
                <PhoneXMarkIcon className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={onAccept}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-green-600 text-white hover:bg-green-700 transition-colors shadow-lg animate-bounce"
                title="Accept"
              >
                {isVideo ? (
                  <VideoCameraIcon className="h-6 w-6" />
                ) : (
                  <PhoneIcon className="h-6 w-6" />
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  const order = ["speaker", "earpiece", "bluetooth"];
                  const next = order[(order.indexOf(audioOutputMode) + 1) % order.length];
                  onChangeAudioOutput?.(next);
                }}
                className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                  audioOutputMode === "speaker"
                    ? "!bg-white !text-[#0F172A] shadow-md"
                    : audioOutputMode === "bluetooth"
                    ? "!bg-[#0866FF] !text-white"
                    : "!bg-slate-800 !text-slate-200 hover:!bg-slate-700"
                }`}
                title={`Audio output: ${audioOutputMode} (click to switch)`}
              >
                {audioOutputMode === "bluetooth" ? (
                  <BluetoothHeadsetIcon className="h-5 w-5" />
                ) : audioOutputMode === "earpiece" ? (
                  <DevicePhoneMobileIcon className="h-5 w-5" />
                ) : (
                  <SpeakerWaveIcon className="h-5 w-5" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                  isMuted
                    ? "bg-red-500/25 text-red-400 ring-1 ring-red-500"
                    : "bg-slate-800 text-white hover:bg-slate-700"
                }`}
                title={isMuted ? "Unmute" : "Mute"}
              >
                <MicrophoneIcon className="h-5 w-5" />
              </button>

              {!isVideo && callState.status === "connected" && (
                <button
                  type="button"
                  disabled={Boolean(videoUpgradeState)}
                  onClick={onRequestVideoUpgrade}
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                    videoUpgradeState === "requesting"
                      ? "bg-[#0866FF] text-white animate-pulse"
                      : "bg-slate-800 text-white hover:bg-[#0866FF]"
                  } disabled:opacity-60`}
                  title="Switch to Video Call"
                >
                  <VideoCameraIcon className="h-5 w-5" />
                </button>
              )}

              {isVideo && (
                <>
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                      isCameraOff
                        ? "bg-red-500/25 text-red-400 ring-1 ring-red-500"
                        : "bg-slate-800 text-white hover:bg-slate-700"
                    }`}
                    title={isCameraOff ? "Turn Camera On" : "Turn Camera Off"}
                  >
                    {isCameraOff ? (
                      <VideoCameraSlashIcon className="h-5 w-5" />
                    ) : (
                      <VideoCameraIcon className="h-5 w-5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onSwitchCamera}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 text-white hover:bg-slate-700 transition-colors"
                    title="Switch Front / Back Camera"
                  >
                    <ArrowPathRoundedSquareIcon className="h-5 w-5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowInviteModal(false);
                  setShowInCallChat((v) => !v);
                }}
                className={`relative flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                  showInCallChat
                    ? "bg-[#10B981] text-white"
                    : "bg-slate-800 text-white hover:bg-slate-700"
                }`}
                title="In-Call Chat"
              >
                <ChatBubbleOvalLeftEllipsisIcon className="h-5 w-5" />
                {inCallMessages.length > 0 && !showInCallChat && (
                  <span className="absolute -right-0.5 -top-0.5 rounded-full bg-[#10B981] px-1.5 text-[9px] font-bold text-white">
                    {inCallMessages.length}
                  </span>
                )}
              </button>

              {onInviteToCall && friends.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowInCallChat(false);
                    setShowInviteModal((v) => !v);
                  }}
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                    showInviteModal
                      ? "bg-[#10B981] text-white"
                      : "bg-slate-800 text-white hover:bg-slate-700"
                  }`}
                  title="Add Person to Call (Group Call)"
                >
                  <UserPlusIcon className="h-5 w-5" />
                </button>
              )}

              <button
                type="button"
                onClick={onEnd}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors shadow-lg"
                title="End Call"
              >
                <PhoneXMarkIcon className="h-6 w-6" />
              </button>
            </>
          )}
        </div>

        {/* In-Call Live Chat Panel */}
        {showInCallChat && (
          <div className="border-t border-white/10 bg-[#0B1120] px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-400">
                Live Call Chat with {callState.peerName}
              </span>
              <button
                type="button"
                onClick={() => setShowInCallChat(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {inCallMessages.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-slate-400">
                  Send a message without disconnecting the call!
                </p>
              ) : (
                inCallMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.isMine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-xl px-3 py-1.5 text-xs ${
                        msg.isMine
                          ? "bg-[#10B981] text-white"
                          : "bg-slate-800 text-slate-100"
                      }`}
                    >
                      {!msg.isMine && (
                        <span className="block text-[9px] font-bold text-emerald-300">
                          {msg.senderName}
                        </span>
                      )}
                      <span>{msg.text}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inCallDraft.trim()) return;
                onSendInCallMessage?.(inCallDraft.trim());
                setInCallDraft("");
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inCallDraft}
                onChange={(e) => setInCallDraft(e.target.value)}
                placeholder="Type a message during call..."
                style={{ backgroundColor: "#1E293B", color: "#FFFFFF" }}
                className="flex-1 rounded-full !bg-[#1E293B] border border-white/20 px-3.5 py-2 text-xs !text-white placeholder-slate-400 focus:outline-none focus:border-[#10B981]"
              />
              <button
                type="submit"
                disabled={!inCallDraft.trim()}
                className="rounded-full bg-[#10B981] hover:bg-[#059669] p-2 text-white disabled:opacity-40"
              >
                <PaperAirplaneIcon className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* Add Another Person (Group Call) Panel */}
        {showInviteModal && (
          <div className="border-t border-white/10 bg-[#0B1120] px-4 py-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-400">
                Add Person to Call
              </span>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1.5">
              {friends
                .filter(
                  (f) =>
                    f.relation === "friends" &&
                    String(f.user_id) !== String(callState.peerId)
                )
                .map((f) => {
                  const alreadyInvited = callParticipants.some(
                    (cp) => String(cp.user_id) === String(f.user_id)
                  );
                  return (
                    <div
                      key={f.user_id}
                      className="flex items-center justify-between rounded-xl bg-slate-900/90 px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={f.profile_pic}
                          alt={f.first_name}
                          className="h-7 w-7 rounded-full object-cover shrink-0"
                        />
                        <span className="text-xs font-semibold text-white truncate">
                          {f.first_name} {f.last_name}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyInvited}
                        onClick={() => onInviteToCall?.(f)}
                        className="rounded-lg bg-[#10B981] hover:bg-[#059669] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                      >
                        {alreadyInvited ? "Invited" : "Add"}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
