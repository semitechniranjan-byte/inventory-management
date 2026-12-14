const STYLE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  ORDERED: "bg-[#cce3fd] text-[#0f4a96]",
  RECEIVED: "bg-[#0aac23]/12 text-[#006c10]",
  CANCELLED: "bg-slate-100 text-slate-500 line-through",
};
const LABEL: Record<string, string> = { DRAFT: "✎ Draft", ORDERED: "📤 Ordered", RECEIVED: "✓ Received", CANCELLED: "Cancelled" };
export default function POStatus({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STYLE[status] ?? ""}`}>{LABEL[status] ?? status}</span>;
}
