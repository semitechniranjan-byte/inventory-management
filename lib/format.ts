const locale = process.env.NEXT_PUBLIC_LOCALE || "en-IN";
const currency = process.env.NEXT_PUBLIC_CURRENCY || "INR";

const moneyFmt = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
const moneyFmt2 = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 });
const numFmt = new Intl.NumberFormat(locale);
const compactFmt = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });

export const money = (v: number | string | { toString(): string }) => moneyFmt.format(Number(v));
export const money2 = (v: number | string | { toString(): string }) => moneyFmt2.format(Number(v));
export const num = (v: number) => numFmt.format(v);
export const compact = (v: number) => compactFmt.format(v);
export const currencySymbol = () =>
  moneyFmt.formatToParts(0).find((p) => p.type === "currency")?.value ?? "";

export function dateTime(d: Date | string) {
  return new Date(d).toLocaleString(locale, {
    timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function date(d: Date | string) {
  return new Date(d).toLocaleDateString(locale, {
    timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
