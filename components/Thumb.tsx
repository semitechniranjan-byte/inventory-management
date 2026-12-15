import { Package } from "lucide-react";

/** Small square product photo, or a placeholder icon. */
export default function Thumb({ src, size = 40, alt = "" }: { src: string | null | undefined; size?: number; alt?: string }) {
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-slate-100" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" /> : <Package className="h-1/2 w-1/2 text-ink-2/40" aria-hidden />}
    </span>
  );
}
