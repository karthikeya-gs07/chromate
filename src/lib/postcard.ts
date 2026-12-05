import type { Crop } from './formats'
import type { Rect } from './templates'
import { textWidth } from './text'

// Postcards (Figma file bqGw6NCdpGJz9h6xe5MK29): portrait node 42:18522, landscape node 44:18557.
// Layouts are in Figma pixels (the short side is 1247), made exactly 2:3 (4×6 in).
// Print: 4×6 in at 300 DPI plus 2.5 mm bleed on every side, exported as PDF.

export const PAPER = '#F2F1D8'
export const DPI = 300
export const BLEED_MM = 2.5
const SHORT_PX = 1247
const PX_PER_IN = SHORT_PX / 4
// Bleed in card px.
export const BLEED = (BLEED_MM / 25.4) * PX_PER_IN

export type Orientation = 'portrait' | 'landscape'
export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export const CORNERS: Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

export type Layout = {
  card: { w: number; h: number }
  trimIn: { w: number; h: number }
  // Background photo, and the colour photo on top of it (at size 1, centred on the background).
  back: Rect
  front: { w: number; h: number }
  // Iconoir icon (24×24 shown 4.5×), centred on a corner of the colour photo.
  iconSize: number
  // Location chip: inside the background (portrait) or the colour photo (landscape).
  chipIn: 'back' | 'front'
  chipInset: number
  // Year (left) and city (right) under the photos.
  footer: { y: number; yearX: number; locationRight: number }
  title: { x: number; y: number; size: number; lineHeight: number }
}

const PORTRAIT_H = SHORT_PX * 1.5
const LANDSCAPE_W = SHORT_PX * 1.5

export const LAYOUTS: Record<Orientation, Layout> = {
  portrait: {
    card: { w: SHORT_PX, h: PORTRAIT_H },
    trimIn: { w: 4, h: 6 },
    back: { x: 29.3, y: 31, w: 1188.5, h: 1536 },
    front: { w: 866.1, h: 1119.4 },
    iconSize: 108.13,
    chipIn: 'back',
    chipInset: 32,
    // Figma's frame is 1847 tall; the extra height goes into the gap above the footer.
    footer: { y: PORTRAIT_H - 59 - 25, yearX: 78.6, locationRight: 1167.5 },
    title: { x: 124.6, y: 1262.6, size: 120.15, lineHeight: 0.8 },
  },
  landscape: {
    card: { w: LANDSCAPE_W, h: SHORT_PX },
    trimIn: { w: 6, h: 4 },
    // Figma's frame is 1847 wide; the background takes the extra width, margins stay 30.
    back: { x: 30, y: 30, w: LANDSCAPE_W - 60, h: 961 },
    front: { w: 1355, h: 729 },
    iconSize: 106,
    chipIn: 'front',
    chipInset: 32,
    footer: { y: 1111, yearX: 80, locationRight: LANDSCAPE_W - 80 },
    title: { x: 146, y: 247, size: 90, lineHeight: 0.9 },
  },
}

export const layoutOf = (card: Pick<Postcard, 'orientation'>) => LAYOUTS[card.orientation]

// Colour photo size: 1 = Figma. Largest = as big as the background allows, with the corner
// icon still fully on the card.
export const FRONT_SCALE_MIN = 0.4
export function frontScaleMax(l: Layout) {
  const cx = l.back.x + l.back.w / 2
  const cy = l.back.y + l.back.h / 2
  const r = l.iconSize / 2
  const w = Math.min(l.back.w, 2 * (Math.min(cx, l.card.w - cx) - r))
  const h = Math.min(l.back.h, 2 * (Math.min(cy, l.card.h - cy) - r))
  return Math.min(w / l.front.w, h / l.front.h)
}

// Colour photo box at a size, always centred on the background.
export function frontBox(l: Layout, scale: number): Rect {
  const w = l.front.w * scale
  const h = l.front.h * scale
  return { x: l.back.x + (l.back.w - w) / 2, y: l.back.y + (l.back.h - h) / 2, w, h }
}

// Icon's top-left in card px: centred on the chosen corner of the colour photo.
export function iconPosition(l: Layout, corner: Corner, front: Rect) {
  const cx = corner.endsWith('right') ? front.x + front.w : front.x
  const cy = corner.startsWith('top') ? front.y : front.y + front.h
  return { x: cx - l.iconSize / 2, y: cy - l.iconSize / 2 }
}

// Pin + white text, same in both layouts.
export const CHIP = { icon: 26.03, gap: 18.02, fontSize: 30.04, lineHeight: 27 }

// The box the chip sits in (bottom-left or bottom-right corner).
export const chipBox = (l: Layout, front: Rect) => (l.chipIn === 'front' ? front : l.back)

export const FOOTER = { height: 25, fontSize: 25.03, tracking: 5.006, color: '#6E6A27', opacity: 0.9 }

export const TITLE_SIZE = { min: 40, max: 320 }

export type TextAlign = 'left' | 'center' | 'right'
export type Tone = { exposure: number; shadows: number; highlights: number }
export const NO_TONE: Tone = { exposure: 0, shadows: 0, highlights: 0 }

export type CardImage = { file: Blob; url: string; width: number; height: number; crop: Crop | null }

export type Postcard = {
  orientation: Orientation
  back: CardImage | null
  // Colour photo. Its crop is stored at size 1 and scaled with frontScale.
  front: CardImage | null
  frontScale: number
  tone: Tone
  // Background in colour instead of black and white (sliders apply either way).
  backColour: boolean
  // x is the anchor for the alignment (left edge / centre / right edge); y is the top.
  title: { text: string; size: number; align: TextAlign; x: number; y: number }
  place: { text: string; side: 'left' | 'right' }
  iconCorner: Corner
  year: string
  location: string
}

export const defaultTitle = (o: Orientation): Postcard['title'] => {
  const t = LAYOUTS[o].title
  return { text: '', size: t.size, align: 'left', x: t.x, y: t.y }
}

export const emptyPostcard = (orientation: Orientation = 'portrait'): Postcard => ({
  orientation,
  back: null,
  front: null,
  frontScale: 1,
  tone: NO_TONE,
  backColour: false,
  title: defaultTitle(orientation),
  place: { text: '', side: 'right' },
  iconCorner: 'top-right',
  year: '',
  location: '',
})

// Crop at size 1 ↔ crop in the scaled box (the photo scales with the box).
export const scaleCrop = (c: Crop, k: number): Crop => ({ zoom: c.zoom, ox: c.ox * k, oy: c.oy * k })
// Colour photo as drawn: crop scaled to the current size.
export const scaledFront = (card: Postcard): CardImage | null =>
  card.front && { ...card.front, crop: card.front.crop && scaleCrop(card.front.crop, card.frontScale) }

export const titleFont = (size: number) => `700 ${size}px Nohemi`
export const mediumFont = (size: number) => `500 ${size}px Nohemi`

export const titleLines = (text: string) => text.replace(/\r\n?/g, '\n').split('\n')

// Title block in card px: left/top/width/height.
export function titleBox(l: Layout, title: Postcard['title'], text = title.text) {
  const lines = titleLines(text)
  const w = Math.max(...lines.map((line) => textWidth(line, titleFont(title.size))))
  const h = lines.length * title.size * l.title.lineHeight
  const left = title.align === 'left' ? title.x : title.align === 'center' ? title.x - w / 2 : title.x - w
  return { left, top: title.y, w, h }
}

// Anchor x for `align` that keeps a block of width w starting at `left`.
export function anchorFor(align: TextAlign, left: number, w: number) {
  return align === 'left' ? left : align === 'center' ? left + w / 2 : left + w
}

// Keeps the title block inside the card.
export function clampTitle(l: Layout, title: Postcard['title']): Postcard['title'] {
  const box = titleBox(l, title, title.text || 'Title')
  const { w, h } = box
  const left = Math.min(Math.max(box.left, 0), Math.max(0, l.card.w - w))
  const top = Math.min(Math.max(title.y, 0), Math.max(0, l.card.h - h))
  return { ...title, x: anchorFor(title.align, left, w), y: top }
}

// ---- Background: black and white (or colour) with exposure / shadows / highlights ----

// Grey value lookup (0–255 luma → 0–255 output). Sliders run −100…100.
export function toneLut({ exposure, shadows, highlights }: Tone): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256)
  const gain = 2 ** (exposure / 50) // ±2 stops
  const s = (shadows / 100) * 0.95
  const h = (highlights / 100) * 0.95
  for (let i = 0; i < 256; i++) {
    let v = i / 255
    v = Math.min(1, v ** 2.2 * gain) ** (1 / 2.2)
    // Shadows move the darks (peak at 1/3), highlights the lights (peak at 2/3); ends stay put.
    v += s * v * (1 - v) ** 2 * 6.75 * 0.15
    v += h * v * v * (1 - v) * 6.75 * 0.15
    lut[i] = Math.round(Math.min(1, Math.max(0, v)) * 255)
  }
  return lut
}

// Rec. 709 luma of RGBA pixels.
export function lumaOf(rgba: Uint8ClampedArray): Uint8Array {
  const out = new Uint8Array(rgba.length / 4)
  for (let i = 0, p = 0; p < out.length; i += 4, p++) {
    out[p] = (rgba[i] * 0.2126 + rgba[i + 1] * 0.7152 + rgba[i + 2] * 0.0722 + 0.5) | 0
  }
  return out
}

// Writes luma through the lookup into RGBA pixels (opaque grey).
export function applyGray(luma: Uint8Array, lut: Uint8ClampedArray, rgba: Uint8ClampedArray) {
  for (let i = 0, p = 0; p < luma.length; i += 4, p++) {
    const v = lut[luma[p]]
    rgba[i] = v
    rgba[i + 1] = v
    rgba[i + 2] = v
    rgba[i + 3] = 255
  }
}

// Colour version: scales each pixel's RGB by the tone change of its luma, so hues stay put.
// `src` is the original pixels; writes into `out` (may not be `src`).
export function applyColour(luma: Uint8Array, lut: Uint8ClampedArray, src: Uint8ClampedArray, out: Uint8ClampedArray) {
  for (let i = 0, p = 0; p < luma.length; i += 4, p++) {
    const l = luma[p]
    const k = l === 0 ? 1 : lut[l] / l
    out[i] = src[i] * k
    out[i + 1] = src[i + 1] * k
    out[i + 2] = src[i + 2] * k
    out[i + 3] = 255
  }
}

// Background pixels through the tone curve, in black and white or colour (in place).
export function applyTone(rgba: Uint8ClampedArray, tone: Tone, colour: boolean, luma = lumaOf(rgba)) {
  const lut = toneLut(tone)
  if (colour) applyColour(luma, lut, rgba, rgba)
  else applyGray(luma, lut, rgba)
}
