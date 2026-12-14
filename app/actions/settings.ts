"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { SETTING_FIELDS } from "@/lib/settings";

export async function saveSettings(_: unknown, form: FormData) {
  await requireAdmin();
  for (const f of SETTING_FIELDS) {
    const value = String(form.get(f.key) ?? "").trim();
    await prisma.setting.upsert({ where: { key: f.key }, create: { key: f.key, value }, update: { value } });
  }
  revalidatePath("/", "layout");
  return { ok: "Settings saved" };
}

/** Wipes everything and reloads the demo data (admin only). */
export async function resetDemoData(_: unknown, form: FormData) {
  await requireAdmin();
  if (form.get("confirm") !== "RESET") return { error: 'Type RESET in capitals to confirm' };
  const { seedDemo } = await import("@/prisma/demo-data");
  await seedDemo(prisma, () => {});
  revalidatePath("/", "layout");
  return { ok: "Demo data loaded – sales history now runs up to today." };
}
