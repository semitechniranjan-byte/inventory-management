"use server";

import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { SETTING_FIELDS } from "@/lib/settings";
import { refreshData } from "@/lib/cache";

export async function saveSettings(_: unknown, form: FormData) {
  await requireAdmin();
  revalidateTag("settings");
  for (const f of SETTING_FIELDS) {
    const value = String(form.get(f.key) ?? "").trim();
    await prisma.setting.upsert({ where: { key: f.key }, create: { key: f.key, value }, update: { value } });
  }
  refreshData();
  return { ok: "Settings saved" };
}

/** Wipes everything and reloads the demo data (admin only). */
export async function resetDemoData(_: unknown, form: FormData) {
  await requireAdmin();
  if (form.get("confirm") !== "RESET") return { error: 'Type RESET in capitals to confirm' };
  const { seedDemo } = await import("@/prisma/demo-data");
  await seedDemo(prisma, () => {});
  revalidateTag("settings");
  refreshData();
  return { ok: "Demo data loaded – sales history now runs up to today." };
}
