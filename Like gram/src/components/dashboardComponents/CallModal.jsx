import { useEffect, useRef, useState } from "react";
import {
  PhoneIcon,
  PhoneXMarkIcon,
  VideoCameraIcon,
  VideoCameraSlashIcon,
  MicrophoneIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  ArrowPathRoundedSquareIcon,
} from "@heroicons/react/24/solid";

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
  isSpeakerOn,
  facingMode,
  onAccept,
  onReject,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onToggleSpeaker,
  onSwitchCamera,
}) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const [seconds, setSeconds] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const isVideo = callState?.callType === "video";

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
    el.volume = 1.0;
    el.muted = !isSpeakerOn;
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
  }, [remoteStream, remoteTrackTick, callState?.status, isVideo, isSpeakerOn]);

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
    el.volume = 1.0;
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

            <div className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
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
            {audioBlocked && (
              <button
                type="button"
                onClick={handleManualAudioUnlock}
                className="mt-3 rounded-full bg-[#0866FF] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0756DB]"
              >
                Tap to Enable Audio
              </button>
            )}
          </div>
        )}

        {/* Touch-Friendly Call Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 bg-[#060913] px-4 py-5">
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
                onClick={onToggleSpeaker}
                className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                  isSpeakerOn
                    ? "bg-white text-slate-900"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
                title={isSpeakerOn ? "Speaker On" : "Speaker Off"}
              >
                {isSpeakerOn ? (
                  <SpeakerWaveIcon className="h-5 w-5" />
                ) : (
                  <SpeakerXMarkIcon className="h-5 w-5" />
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
                onClick={onEnd}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors shadow-lg"
                title="End Call"
              >
                <PhoneXMarkIcon className="h-6 w-6" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
