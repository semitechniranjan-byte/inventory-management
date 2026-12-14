import SettingsForm from "@/components/SettingsForm";
import { PageHeader } from "@/components/ui";
import { getSettings, SETTING_FIELDS } from "@/lib/settings";

export default async function SettingsPage() {
  const values = await getSettings();
  return (
    <>
      <PageHeader title="Shop settings" subtitle="Shown on invoices, purchase orders and WhatsApp messages" />
      <SettingsForm fields={SETTING_FIELDS} values={values} />
    </>
  );
}
