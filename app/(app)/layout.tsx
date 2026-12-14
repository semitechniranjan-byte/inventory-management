import Sidebar from "@/components/Sidebar";
import { getAlertCount } from "@/lib/inventory";
import { requireSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, alertCount, settings] = await Promise.all([requireSession(), getAlertCount(), getSettings()]);
  return (
    <div className="min-h-screen">
      <Sidebar alertCount={alertCount} shop={settings.shopName} user={{ name: session.name, role: session.role }} />
      <main className="lg:pl-60 print:pl-0">
        <div className="mx-auto max-w-7xl p-4 sm:p-6 print:max-w-none print:p-0">{children}</div>
      </main>
    </div>
  );
}
