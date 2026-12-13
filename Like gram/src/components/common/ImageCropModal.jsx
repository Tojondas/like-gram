import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { XMarkIcon, CheckIcon, MagnifyingGlassPlusIcon } from "@heroicons/react/24/outline";

const PRESETS = {
  avatar: [
    { id: "1:1", label: "Profile (1:1)", aspect: 1, outW: 512, outH: 512 },
  ],
  cover: [
    { id: "3:1", label: "Cover (3:1)", aspect: 3, outW: 1200, outH: 400 },
  ],
  post: [
    { id: "4:3", label: "Standard (4:3)", aspect: 4 / 3, outW: 1200, outH: 900 },
    { id: "1:1", label: "Square (1:1)", aspect: 1, outW: 1080, outH: 1080 },
    { id: "16:9", label: "Wide (16:9)", aspect: 16 / 9, outW: 1280, outH: 720 },
    { id: "4:5", label: "Portrait (4:5)", aspect: 4 / 5, outW: 960, outH: 1200 },
  ],
};

export default function ImageCropModal({
  isOpen,
  imageSrc,
  mode = "post", // "avatar" | "cover" | "post"
  onCancel,
  onCropComplete,
}) {
  const options = PRESETS[mode] || PRESETS.post;
  const [selectedPreset, setSelectedPreset] = useState(options[0]);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [imgSize, setImgSize] = useState({ w: 1, h: 1 });
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const imgRef = useRef(null);

  useEffect(() => {
    setSelectedPreset((PRESETS[mode] || PRESETS.post)[0]);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [imageSrc, mode, isOpen]);

  if (!isOpen || !imageSrc) return null;

  const boxW = mode === "cover" ? 360 : 300;
  const boxH = Math.round(boxW / selectedPreset.aspect);

  const minScale = Math.max(boxW / imgSize.w, boxH / imgSize.h);
  const scale = minScale * zoom;
  const drawW = imgSize.w * scale;
  const drawH = imgSize.h * scale;
  const maxOffsetX = Math.max(0, (drawW - boxW) / 2);
  const maxOffsetY = Math.max(0, (drawH - boxH) / 2);

  const clampOffset = (nx, ny) => ({
    x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nx)),
    y: Math.max(-maxOffsetY, Math.min(maxOffsetY, ny)),
  });

  const handlePointerDown = (e) => {
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    setDragging(true);
    dragStartRef.current = { x: clientX, y: clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy));
  };

  const handlePointerUp = () => setDragging(false);

  const handleApply = () => {
    const img = imgRef.current;
    if (!img) return;
    const canvas = document.createElement("canvas");
    canvas.width = selectedPreset.outW;
    canvas.height = selectedPreset.outH;
    const ctx = canvas.getContext("2d");

    const imgLeft = boxW / 2 - drawW / 2 + offset.x;
    const imgTop = boxH / 2 - drawH / 2 + offset.y;
    const sx = Math.max(0, -imgLeft / scale);
    const sy = Math.max(0, -imgTop / scale);
    const sw = Math.min(imgSize.w - sx, boxW / scale);
    const sh = Math.min(imgSize.h - sy, boxH / scale);

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const croppedDataUrl = canvas.toDataURL("image/jpeg", 0.88);
    onCropComplete(croppedDataUrl);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#111111] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-[#111827] dark:text-white">
              Crop &amp; Adjust Photo
            </h3>
            <p className="text-[11px] text-[#65676B] dark:text-neutral-400">
              Drag to reposition and zoom to fit perfectly
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-[#65676B] hover:bg-[#F0F2F5] dark:hover:bg-neutral-800"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Aspect ratio presets & live output size */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedPreset(opt);
                  setOffset({ x: 0, y: 0 });
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  selectedPreset.id === opt.id
                    ? "bg-[#0866FF] text-white"
                    : "bg-[#F0F2F5] dark:bg-neutral-800 text-[#65676B] dark:text-neutral-300"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[11px] font-semibold text-[#0866FF] dark:text-blue-400">
            Size: {selectedPreset.outW} × {selectedPreset.outH} px
          </span>
        </div>

        {/* Crop Viewport */}
        <div className="flex justify-center bg-black/90 rounded-xl p-4 overflow-hidden select-none">
          <div
            onMouseDown={handlePointerDown}
            onTouchStart={handlePointerDown}
            style={{ width: boxW, height: boxH }}
            className={`relative overflow-hidden border-2 border-[#0866FF] cursor-grab active:cursor-grabbing ${
              mode === "avatar" ? "rounded-full" : "rounded-lg"
            }`}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                setImgSize({
                  w: e.currentTarget.naturalWidth || 1,
                  h: e.currentTarget.naturalHeight || 1,
                });
              }}
              style={{
                width: drawW,
                height: drawH,
                left: boxW / 2 - drawW / 2 + offset.x,
                top: boxH / 2 - drawH / 2 + offset.y,
              }}
              className="absolute max-w-none pointer-events-none"
            />
          </div>
        </div>

        {/* Zoom Slider */}
        <div className="mt-4 flex items-center gap-3">
          <MagnifyingGlassPlusIcon className="h-4 w-4 text-[#65676B] dark:text-neutral-400 shrink-0" />
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => {
              const nextZoom = Number(e.target.value);
              setZoom(nextZoom);
              setOffset((prev) => clampOffset(prev.x, prev.y));
            }}
            className="w-full accent-[#0866FF]"
          />
          <span className="text-xs font-semibold text-[#65676B] dark:text-neutral-400 w-10 text-right">
            {zoom.toFixed(1)}x
          </span>
        </div>

        {/* Actions */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg bg-[#E4E6EB] dark:bg-neutral-800 px-4 py-2 text-xs font-semibold text-[#111827] dark:text-neutral-200 hover:bg-[#D8DADF]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0866FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0756DB]"
          >
            <CheckIcon className="h-4 w-4" />
            Crop &amp; Use Photo
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
