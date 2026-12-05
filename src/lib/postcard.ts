import type { Crop } from './formats'
import type { Rect } from './templates'
import { textWidth } from './text'

// Portrait postcard (Figma file bqGw6NCdpGJz9h6xe5MK29, node 42:18522).
// Layout is in Figma pixels: the card is 1247 wide, made exactly 2:3 (4×6 in) tall.
// Print: 4×6 in at 300 DPI plus 2.5 mm bleed on every side, exported as PDF.

export const CARD = { w: 1247, h: 1870.5 }
export const PAPER = '#F2F1D8'

export const TRIM_IN = { w: 4, h: 6 }
export const DPI = 300
export const BLEED_MM = 2.5
// Template px per inch, and the bleed in template px.
const PX_PER_IN = CARD.w / TRIM_IN.w
export const BLEED = (BLEED_MM / 25.4) * PX_PER_IN

// Black-and-white background, and the colour photo on top of it.
export const BACK: Rect = { x: 29.3, y: 31, w: 1188.5, h: 1536 }
export const FRONT: Rect = { x: 193.4, y: 239.3, w: 866.1, h: 1119.4 }

// Iconoir icon, centred on a corner of the colour photo (Figma: top right). Iconoir icons are
// 24×24, shown 4.5× (stroke 1.5 → 6.75).
export const ICON = { size: 108.13 }
export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export const CORNERS: Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

// Icon's top-left in card px. Figma's top-right placement is mirrored for the other corners.
export function iconPosition(corner: Corner) {
  const dx = 3.7 // Figma: icon centre sits this far inside the photo's right edge…
  const dy = 1 // …and this far above its top edge.
  const right = corner.endsWith('right')
  const top = corner.startsWith('top')
  const cx = right ? FRONT.x + FRONT.w - dx : FRONT.x + dx
  const cy = top ? FRONT.y - dy : FRONT.y + FRONT.h + dy
  return { x: cx - ICON.size / 2, y: cy - ICON.size / 2 }
}

// Location chip: pin + white text, inside the bottom-left or bottom-right corner of the background.
export const CHIP = { inset: 32, icon: 26.03, gap: 18.02, fontSize: 30.04, lineHeight: 27 }

// Year (left) and city (right) under the photos.
export const FOOTER = {
  y: CARD.h - 59 - 25,
  height: 25,
  fontSize: 25.03,
  tracking: 5.006,
  color: '#6E6A27',
  opacity: 0.9,
  yearX: 78.6,
  locationRight: 1167.5,
}

export const TITLE_LINE_HEIGHT = 0.8
export const TITLE_SIZE = { min: 50, max: 320, initial: 120.15 }

export type TextAlign = 'left' | 'center' | 'right'
export type Tone = { exposure: number; shadows: number; highlights: number }
export const NO_TONE: Tone = { exposure: 0, shadows: 0, highlights: 0 }

export type CardImage = { file: Blob; url: string; width: number; height: number; crop: Crop | null }

export type Postcard = {
  back: CardImage | null
  front: CardImage | null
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

export const emptyPostcard = (): Postcard => ({
  back: null,
  front: null,
  tone: NO_TONE,
  backColour: false,
  title: { text: '', size: TITLE_SIZE.initial, align: 'left', x: 124.6, y: 1262.6 },
  place: { text: '', side: 'right' },
  iconCorner: 'top-right',
  year: '',
  location: '',
})

export const titleFont = (size: number) => `700 ${size}px Nohemi`
export const mediumFont = (size: number) => `500 ${size}px Nohemi`

export const titleLines = (text: string) => text.replace(/\r\n?/g, '\n').split('\n')

// Title block in card px: left/top/width/height.
export function titleBox(title: Postcard['title'], text = title.text) {
  const lines = titleLines(text)
  const w = Math.max(...lines.map((l) => textWidth(l, titleFont(title.size))))
  const h = lines.length * title.size * TITLE_LINE_HEIGHT
  const left = title.align === 'left' ? title.x : title.align === 'center' ? title.x - w / 2 : title.x - w
  return { left, top: title.y, w, h }
}

// Anchor x for `align` that keeps a block of width w starting at `left`.
export function anchorFor(align: TextAlign, left: number, w: number) {
  return align === 'left' ? left : align === 'center' ? left + w / 2 : left + w
}

// Keeps the title block inside the card.
export function clampTitle(title: Postcard['title'], w: number, h: number): Postcard['title'] {
  const box = titleBox(title)
  const left = Math.min(Math.max(box.left, 0), Math.max(0, CARD.w - w))
  const top = Math.min(Math.max(title.y, 0), Math.max(0, CARD.h - h))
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
