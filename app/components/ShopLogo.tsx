"use client";

import { BRAND_LOGO, BRAND_EN } from "@/lib/brand";

/** The shop logo from Store Settings (uploaded logo, else /logo.png). Use instead of a hard-coded <img src="/logo.png">. */
export default function ShopLogo({ className = "", alt }: { className?: string; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={BRAND_LOGO} alt={alt ?? `${BRAND_EN} logo`} className={className} />;
}
