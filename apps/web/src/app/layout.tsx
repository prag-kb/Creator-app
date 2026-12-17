import type { Metadata } from "next";
import { Geist, Inter } from "next/font/google";
import "./globals.css";

/** App font (Figma: Geist). */
const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

/** Only the lo-fi landing page uses Inter. */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Creators.app",
    template: "%s · Creators.app",
  },
  description: "Get paid for your time, and let brands come to you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${inter.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
