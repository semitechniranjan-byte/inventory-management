import Sidebar from "@/components/Sidebar";
import { getAlertCount } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const alertCount = await getAlertCount();
  return (
    <div className="min-h-screen">
      <Sidebar alertCount={alertCount} shop={process.env.NEXT_PUBLIC_SHOP_NAME || "StockPilot"} />
      <main className="lg:pl-60 print:pl-0">
        <div className="mx-auto max-w-7xl p-4 sm:p-6">{children}</div>
      </main>
    </div>
  );
}
