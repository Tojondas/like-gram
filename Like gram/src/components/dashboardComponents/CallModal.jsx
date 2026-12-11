import { useEffect, useRef, useState } from "react";
import {
  PhoneIcon,
  PhoneXMarkIcon,
  VideoCameraIcon,
  VideoCameraSlashIcon,
  MicrophoneIcon,
} from "@heroicons/react/24/solid";

export default function CallModal({
  callState,
  localStream,
  remoteStream,
  isMuted,
  isCameraOff,
  onAccept,
  onReject,
  onEnd,
  onToggleMute,
  onToggleCamera,
}) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callState?.status]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callState?.status]);

  useEffect(() => {
    if (callState?.status !== "connected") {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [callState?.status]);

  if (!callState) return null;

  const isVideo = callState.callType === "video";
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl">
        {/* Audio element for voice calls */}
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        {/* Video area or Avatar area */}
        {isVideo && callState.status === "connected" ? (
          <div className="relative h-72 w-full bg-black">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
            {localStream && (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="absolute bottom-3 right-3 h-24 w-20 rounded-xl border-2 border-white/40 bg-slate-800 object-cover shadow-lg"
              />
            )}
            <div className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold">
              {callState.peerName} · {mins}:{secs}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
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
                ? `Incoming ${isVideo ? "Video" : "Voice"} Call...`
                : callState.status === "calling"
                ? `Calling (${isVideo ? "Video" : "Voice"})...`
                : `Connected · ${mins}:${secs}`}
            </p>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-4 bg-slate-950/80 px-6 py-5">
          {callState.status === "incoming" ? (
            <>
              <button
                type="button"
                onClick={onReject}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors"
                title="Decline"
              >
                <PhoneXMarkIcon className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={onAccept}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-green-600 text-white hover:bg-green-700 transition-colors"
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
                onClick={onToggleMute}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                  isMuted
                    ? "bg-red-500/20 text-red-400 ring-1 ring-red-500"
                    : "bg-slate-800 text-white hover:bg-slate-700"
                }`}
                title={isMuted ? "Unmute" : "Mute"}
              >
                <MicrophoneIcon className="h-5 w-5" />
              </button>
              {isVideo && (
                <button
                  type="button"
                  onClick={onToggleCamera}
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                    isCameraOff
                      ? "bg-red-500/20 text-red-400 ring-1 ring-red-500"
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
              )}
              <button
                type="button"
                onClick={onEnd}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors"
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
