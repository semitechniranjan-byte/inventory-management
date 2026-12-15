import Sidebar from "@/components/Sidebar";
import { getAlertCountCached, getAlertListCached, getSettingsCached } from "@/lib/cache";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, alertCount, alertList, settings] = await Promise.all([requireSession(), getAlertCountCached(), getAlertListCached(), getSettingsCached()]);
  return (
    <div className="min-h-screen">
      <Sidebar alertCount={alertCount} alertList={alertList} shop={settings.shopName} user={{ name: session.name, role: session.role }} />
      <main className="lg:pl-60 print:pl-0">
        <div className="mx-auto max-w-7xl px-3 pb-24 pt-4 sm:p-6 sm:pb-24 lg:pb-6 print:max-w-none print:p-0">{children}</div>
      </main>
    </div>
  );
}
