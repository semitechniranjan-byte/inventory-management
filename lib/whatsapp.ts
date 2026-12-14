/** Builds a free wa.me link (opens WhatsApp with the message ready to send). */
export function waLink(phone: string | null | undefined, text: string) {
  let p = (phone || "").replace(/\D/g, "");
  if (p.length === 10) p = "91" + p; // Indian mobile without country code
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}
