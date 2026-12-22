import { prisma } from "./prisma";

export const SETTING_FIELDS = [
  { key: "shopName", label: "Shop name", placeholder: "e.g. Sai Building Materials & Furniture" },
  { key: "address", label: "Address", placeholder: "Shop no, street, city, PIN" },
  { key: "phone", label: "Phone", placeholder: "+91 98xxxxxxx" },
  { key: "email", label: "Email", placeholder: "" },
  { key: "gstin", label: "GSTIN", placeholder: "15-character GST number (leave blank if not registered)" },
  { key: "upiId", label: "UPI ID (for payment QR on invoice)", placeholder: "e.g. shopname@okaxis" },
  { key: "invoiceFooter", label: "Invoice footer / terms", placeholder: "Goods once sold will not be taken back…" },
] as const;

export type Settings = Record<(typeof SETTING_FIELDS)[number]["key"], string> & { logo: string };

export async function getSettings(): Promise<Settings> {
  const rows = await prisma.setting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const out = {} as Settings;
  for (const f of SETTING_FIELDS) out[f.key] = map[f.key] ?? "";
  out.logo = map.logo ?? "";
  if (!out.shopName) out.shopName = process.env.NEXT_PUBLIC_SHOP_NAME || "SS Enterprises";
  if (!out.invoiceFooter) out.invoiceFooter = "Thank you for your purchase!";
  return out;
}
