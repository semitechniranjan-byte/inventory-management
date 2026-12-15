"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export type CashState = { ok?: string; error?: string } | null;

/** Save the day's opening cash and the cash counted at closing. */
export async function saveCashClose(_: CashState, form: FormData): Promise<CashState> {
  const session = await requireSession();
  const day = String(form.get("day") || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Invalid date" };
  const opening = Number(form.get("opening") || 0);
  const countedRaw = String(form.get("counted") ?? "").trim();
  const counted = countedRaw === "" ? null : Number(countedRaw);
  if (!(opening >= 0) || (counted !== null && !(counted >= 0))) return { error: "Amounts must be 0 or more" };
  const data = { opening: Math.round(opening * 100) / 100, counted: counted === null ? null : Math.round(counted * 100) / 100, note: String(form.get("note") || "").trim() || null, updatedBy: session.name };
  await prisma.cashClose.upsert({ where: { day }, create: { day, ...data }, update: data });
  revalidatePath("/closing");
  return { ok: "Cash count saved" };
}
