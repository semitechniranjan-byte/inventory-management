"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { refreshData } from "@/lib/cache";

/**
 * Remove a customer who no longer comes. With no bills the saved entry is deleted;
 * with old bills they are only hidden (bills, dues and reports stay correct) until a new bill.
 */
export async function removeCustomer(form: FormData) {
  await requireAdmin();
  const name = String(form.get("name") || "").trim() || null;
  const phone = String(form.get("phone") || "").trim() || null;
  if (!name && !phone) return;
  const matchSale = phone ? { customerPhone: phone } : { customerPhone: null, customerName: { equals: name!, mode: "insensitive" as const } };
  const matchSaved = phone ? { phone } : { phone: null, name: { equals: name!, mode: "insensitive" as const } };
  const bills = await prisma.sale.count({ where: matchSale });
  if (bills === 0) {
    await prisma.customer.deleteMany({ where: matchSaved });
  } else {
    const saved = await prisma.customer.findFirst({ where: matchSaved });
    if (saved) await prisma.customer.updateMany({ where: matchSaved, data: { hiddenAt: new Date() } });
    else await prisma.customer.create({ data: { name: name ?? phone!, phone, hiddenAt: new Date() } });
  }
  refreshData();
}
