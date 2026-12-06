/**
 * Preferred Colour Theme (Store Settings > Colour Theme).
 *
 * One chosen colour drives five CSS variables used by every screen through Tailwind
 * (bg-brand, text-brand-dark, from-brand-deep, bg-brand-tint, bg-brand-soft …):
 *   --brand       buttons, highlights
 *   --brand-dark  hover / pressed
 *   --brand-deep  gradient ends, deep headers
 *   --brand-tint  page and panel background tint
 *   --brand-soft  soft fills
 * The default (ruby from the logo) keeps its exact hand-picked cream shades; any other colour
 * gets shades derived from it. The logo gold (#C9A063) is fixed and not part of the theme.
 */

export const DEFAULT_CARD_COLOR = '#A4164E'

const THEME_CACHE_KEY = 'shop-card-color'

export type ThemePalette = { brand: string; dark: string; deep: string; tint: string; soft: string }

const DEFAULT_PALETTE: ThemePalette = {
  brand: '#A4164E',
  dark: '#85103E',
  deep: '#5E0B2B',
  tint: '#FFF7EE',
  soft: '#FBEFE6',
}

/** Ready-made choices shown in Store Settings. */
export const THEME_PRESETS: { name: string; hex: string }[] = [
  { name: 'Ruby Rose', hex: '#A4164E' },
  { name: 'Bridal Maroon', hex: '#7A1030' },
  { name: 'Rani Pink', hex: '#C2185B' },
  { name: 'Wine Plum', hex: '#6B1E4F' },
  { name: 'Royal Purple', hex: '#5B2A86' },
  { name: 'Peacock Blue', hex: '#0F5E7A' },
  { name: 'Emerald', hex: '#0E6B4F' },
  { name: 'Antique Gold', hex: '#9A7330' },
  { name: 'Charcoal', hex: '#2E2A2B' },
]

type Rgb = { r: number; g: number; b: number }

export const normalizeHex = (value: string): string => {
  const raw = (value || '').trim()
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(raw)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toUpperCase()
  const full = /^#?([0-9a-f]{6})$/i.exec(raw)
  return full ? `#${full[1].toUpperCase()}` : ''
}

export const isValidHex = (value: string) => normalizeHex(value) !== ''

const toRgb = (hex: string): Rgb => {
  const safe = normalizeHex(hex) || DEFAULT_CARD_COLOR
  return { r: parseInt(safe.slice(1, 3), 16), g: parseInt(safe.slice(3, 5), 16), b: parseInt(safe.slice(5, 7), 16) }
}

const toHex = ({ r, g, b }: Rgb) =>
  `#${[r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`.toUpperCase()

const mix = (a: Rgb, b: Rgb, amount: number): Rgb => ({
  r: a.r + (b.r - a.r) * amount,
  g: a.g + (b.g - a.g) * amount,
  b: a.b + (b.b - a.b) * amount,
})

const WHITE: Rgb = { r: 255, g: 255, b: 255 }
const BLACK: Rgb = { r: 0, g: 0, b: 0 }
/** Warm cream from the logo background, blended into derived tints so pages stay soft, not stark. */
const CREAM: Rgb = { r: 255, g: 248, b: 240 }

/** The five theme shades for a chosen colour. */
export const themePalette = (hex?: string | null): ThemePalette => {
  const base = normalizeHex(hex || '') || DEFAULT_CARD_COLOR
  if (base === DEFAULT_CARD_COLOR) return DEFAULT_PALETTE
  const rgb = toRgb(base)
  return {
    brand: base,
    dark: toHex(mix(rgb, BLACK, 0.2)),
    deep: toHex(mix(rgb, BLACK, 0.45)),
    tint: toHex(mix(mix(rgb, WHITE, 0.94), CREAM, 0.5)),
    soft: toHex(mix(mix(rgb, WHITE, 0.88), CREAM, 0.4)),
  }
}

/** CSS custom properties for a chosen colour (also usable as an inline style on a server-rendered page). */
export const themeCssVars = (hex?: string | null): Record<string, string> => {
  const p = themePalette(hex)
  return {
    '--brand': p.brand,
    '--brand-dark': p.dark,
    '--brand-deep': p.deep,
    '--brand-tint': p.tint,
    '--brand-soft': p.soft,
  }
}

/** Readable text colour on top of the theme colour (white unless very light). */
export const contrastOn = (hex: string): '#FFFFFF' | '#111111' => {
  const { r, g, b } = toRgb(hex)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.68 ? '#111111' : '#FFFFFF'
}

/** Applies a colour to the whole app now. With cache (default) it is remembered for the next load. */
export const applyShopTheme = (hex?: string | null, cache = true) => {
  if (typeof document === 'undefined') return
  const base = normalizeHex(hex || '') || DEFAULT_CARD_COLOR
  const root = document.documentElement
  for (const [k, v] of Object.entries(themeCssVars(base))) root.style.setProperty(k, v)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', base)
  if (cache) {
    try {
      window.localStorage.setItem(THEME_CACHE_KEY, base)
    } catch {
      // Ignore storage failures
    }
  }
}

export const readCachedCardColor = (): string => {
  if (typeof window === 'undefined') return DEFAULT_CARD_COLOR
  try {
    return normalizeHex(window.localStorage.getItem(THEME_CACHE_KEY) || '') || DEFAULT_CARD_COLOR
  } catch {
    return DEFAULT_CARD_COLOR
  }
}

/** Current theme colour as a hex value, for places that need a literal colour (charts, PDFs). */
export const resolveCardColorHex = (): string => readCachedCardColor()

/** Current palette, for charts and PDFs. */
export const currentPalette = (): ThemePalette => themePalette(readCachedCardColor())

/**
 * Tiny script for <head>: applies the remembered colour before the first paint, so a custom
 * theme never flashes the default ruby. Mirrors themePalette() above.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var h=localStorage.getItem('${THEME_CACHE_KEY}');if(!h||!/^#[0-9a-fA-F]{6}$/.test(h)||h.toUpperCase()==='${DEFAULT_CARD_COLOR}')return;
var p=function(s){return[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)]},
m=function(a,b,t){return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]},
x=function(c){return'#'+c.map(function(n){return Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,'0')}).join('')},
c=p(h),W=[255,255,255],K=[0,0,0],C=[255,248,240],r=document.documentElement.style;
r.setProperty('--brand',h);r.setProperty('--brand-dark',x(m(c,K,.2)));r.setProperty('--brand-deep',x(m(c,K,.45)));
r.setProperty('--brand-tint',x(m(m(c,W,.94),C,.5)));r.setProperty('--brand-soft',x(m(m(c,W,.88),C,.4)));}catch(e){}})();`

// ── Helpers used by the shared Store Settings colour picker ─────────────────
/** Colour choices shown in Store Settings (name + hex). */
export const CARD_COLOR_OPTIONS: { name: string; hex: string }[] = THEME_PRESETS

/** Hex values only, for older callers. */
export const CARD_COLOR_PRESETS: string[] = THEME_PRESETS.map((t) => t.hex)

/** Lighten (amount > 0, towards white) or darken (amount < 0, towards black) a colour. */
export const shadeHex = (hex: string, amount: number): string => {
  const { r, g, b } = toRgb(hex)
  const adj = (c: number) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount))
  return toHex({ r: adj(r), g: adj(g), b: adj(b) })
}

/** The current theme's soft tint, as a hex value. */
export const resolveCardSoftHex = (): string => currentPalette().soft
