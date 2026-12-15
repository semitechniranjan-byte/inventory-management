"use client";

import { useRef, useState } from "react";
import { Camera, ImageIcon, Trash2 } from "lucide-react";

/** Pick or take a photo; it is shrunk in the browser (max 640px JPEG) before upload. */
export default function PhotoPicker({
  current, name = "photo", removeName = "removePhoto", max = 640, png = false, what = "photo", hint = "Take a picture or choose from gallery.",
}: { current: string | null; name?: string; removeName?: string; max?: number; png?: boolean; what?: string; hint?: string }) {
  const [preview, setPreview] = useState<string | null>(current);
  const [data, setData] = useState("");
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d")!;
      if (!png) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const url = png ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.78);
      setData(url);
      setPreview(url);
      setRemoved(false);
      setBusy(false);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => setBusy(false);
    img.src = URL.createObjectURL(f);
  };

  return (
    <div className="flex items-center gap-4">
      <input type="hidden" name={name} value={data} />
      <input type="hidden" name={removeName} value={removed ? "1" : ""} />
      <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/10 bg-slate-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt={what} className={`h-full w-full ${png ? "object-contain p-1" : "object-cover"}`} /> : <ImageIcon className="h-8 w-8 text-ink-2/50" />}
      </div>
      <div className="space-y-2">
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" onClick={() => file.current?.click()} className="btn-ghost py-1.5 text-sm" disabled={busy}>
          <Camera className="h-4 w-4" /> {busy ? "Processing..." : preview ? `Change ${what}` : `Add ${what}`}
        </button>
        {preview && (
          <button type="button" onClick={() => { setPreview(null); setData(""); setRemoved(true); if (file.current) file.current.value = ""; }} className="flex items-center gap-1 text-xs text-red-600 hover:underline">
            <Trash2 className="h-3.5 w-3.5" /> Remove {what}
          </button>
        )}
        <p className="text-xs text-ink-2">{hint}</p>
      </div>
    </div>
  );
}
