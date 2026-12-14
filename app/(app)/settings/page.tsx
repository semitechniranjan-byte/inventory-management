import ResetDemoForm from "@/components/ResetDemoForm";
import SettingsForm from "@/components/SettingsForm";
import { PageHeader } from "@/components/ui";
import { getSettings, SETTING_FIELDS } from "@/lib/settings";

// the demo reset can take a while on a remote database
export const maxDuration = 60;

export default async function SettingsPage() {
  const values = await getSettings();
  return (
    <>
      <PageHeader title="Shop settings" subtitle="Shown on invoices, purchase orders and WhatsApp messages" />
      <div className="space-y-6">
        <SettingsForm key={values.shopName + values.gstin} fields={SETTING_FIELDS} values={values} />
        <ResetDemoForm />
      </div>
    </>
  );
}
