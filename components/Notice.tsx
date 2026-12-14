import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const STYLE = {
  success: { cls: "border-green-200 bg-green-50 text-[#006c10]", Icon: CheckCircle2 },
  error: { cls: "border-red-200 bg-red-50 text-red-700", Icon: AlertCircle },
  info: { cls: "border-black/10 bg-white text-ink", Icon: Info },
};

export default function Notice({ tone, children, className = "" }: { tone: keyof typeof STYLE; children: React.ReactNode; className?: string }) {
  const { cls, Icon } = STYLE[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${cls} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
