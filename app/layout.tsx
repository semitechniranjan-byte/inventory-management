import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Same clean font on every phone and computer.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_SHOP_NAME || "StockPilot",
  description: "Inventory, sales and re-order management",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
