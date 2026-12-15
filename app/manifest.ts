import type { MetadataRoute } from "next";

// Lets phones open the website full-screen like an app ("Add to Home screen").
export default function manifest(): MetadataRoute.Manifest {
  const name = process.env.NEXT_PUBLIC_SHOP_NAME || "StockPilot";
  return {
    name,
    short_name: name.length > 12 ? "StockPilot" : name,
    description: "Billing, stock and udhaar for your shop",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f9",
    theme_color: "#0b1f3a",
    orientation: "portrait",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
