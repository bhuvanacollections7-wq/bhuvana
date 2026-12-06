import type { Metadata, Viewport } from "next";
import { Great_Vibes, Playfair_Display, Poppins } from "next/font/google";
import "./globals.css";
import PWAHandler from "./components/PWAHandler";
import ShopProfileSync from "./components/ShopProfileSync";
import { ToastHost } from "@/lib/toast";
import { THEME_BOOT_SCRIPT } from "@/lib/shopTheme";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

// Calligraphy script for the shop wordmark ("Bhuvana"); used through Tailwind's font-script.
const greatVibes = Great_Vibes({
  variable: "--font-script-face",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

// Elegant display serif for titles (bridal look); used through Tailwind's font-serif.
const playfair = Playfair_Display({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#A4164E",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: "Bhuvana Bridal and Covering - POS",
  description: "Bhuvana Bridal and Covering Billing, Inventory & Store Management",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bhuvana Bridal and Covering",
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${playfair.variable} ${greatVibes.variable} h-full antialiased`}
    >
      <head>
        {/* Apply the shop's chosen colour theme before first paint (no flash of the default). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Bhuvana Bridal and Covering" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body className="min-h-full flex flex-col bg-brand-tint text-[#111111]">
        <div id="print-root" />
        {children}
        <PWAHandler />
        <ShopProfileSync />
        <ToastHost />
      </body>
    </html>
  );
}
