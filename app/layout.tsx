import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { getSettingsCached } from "@/lib/cache";

// Same clean font on every phone and computer.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

/** Browser tab and phone home-screen name come from Shop Settings. */
export async function generateMetadata(): Promise<Metadata> {
  const { shopName } = await getSettingsCached();
  return {
    title: shopName,
    description: "Inventory, sales and re-order management",
    appleWebApp: { capable: true, title: shopName, statusBarStyle: "black-translucent" },
    icons: { apple: "/apple-touch-icon.png" },
  };
}

// App-like on phones: navy status bar, fits notches, no accidental zoom on inputs.
export const viewport: Viewport = {
  themeColor: "#0b1f3a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
