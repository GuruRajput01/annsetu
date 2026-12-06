import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Hind } from "next/font/google";
import "./globals.css";

// Bricolage Grotesque gives headings a characterful, slightly chunky voice.
// Hind is chosen for body text because it supports both Latin and Devanagari,
// so menus can carry Hindi names later.
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Hind({ subsets: ["latin", "devanagari"], weight: ["400", "500", "600"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "ANNPATH – Smart Restaurant Management",
    template: "%s | ANNPATH",
  },
  description:
    "ANNPATH helps restaurants manage digital menus, QR ordering, tables and customer experiences with ease.",
  applicationName: "ANNPATH",
  verification: {
    google: "mK84_upvfQd9LYEh8fSGjPEH9z5dkNa0cfAdEL-MzP4",
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1F4D3A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
