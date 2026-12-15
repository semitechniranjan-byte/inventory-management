"use server";

import { updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { SETTING_FIELDS } from "@/lib/settings";
import { refreshData } from "@/lib/cache";

export async function saveSettings(_: unknown, form: FormData) {
  await requireAdmin();
  updateTag("settings");
  for (const f of SETTING_FIELDS) {
    const value = String(form.get(f.key) ?? "").trim();
    await prisma.setting.upsert({ where: { key: f.key }, create: { key: f.key, value }, update: { value } });
  }
  const logo = String(form.get("logo") || "");
  if (logo) {
    if (!/^data:image\/(png|jpeg);base64,/.test(logo) || logo.length > 300_000) return { ok: undefined, error: "Logo is too large or not an image" };
    await prisma.setting.upsert({ where: { key: "logo" }, create: { key: "logo", value: logo }, update: { value: logo } });
  } else if (form.get("removeLogo") === "1") {
    await prisma.setting.deleteMany({ where: { key: "logo" } });
  }
  refreshData();
  return { ok: "Settings saved" };
}

/** Wipes everything and reloads the demo data (admin only). */
export async function resetDemoData(_: unknown, form: FormData) {
  await requireAdmin();
  if (form.get("confirm") !== "RESET") return { error: 'Type RESET in capitals to confirm' };
  const [{ seedDemo }, { PrismaClient }] = await Promise.all([import("@/prisma/demo-data"), import("@prisma/client")]);
  const client = new PrismaClient(); // plain client: the seed writes every column
  try {
    await seedDemo(client, () => {});
  } finally {
    await client.$disconnect();
  }
  updateTag("settings");
  refreshData();
  return { ok: "Demo data loaded – sales history now runs up to today." };
}
