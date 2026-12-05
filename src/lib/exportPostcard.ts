import type { Rect } from './templates'
import { coverScale, resolveCrop } from './crop'
import { buildPdf } from './pdf'
import { shareOrDownload } from './exportImages'
import {
  applyTone,
  BLEED_MM,
  CHIP,
  chipBox,
  DPI,
  FOOTER,
  frontBox,
  iconPosition,
  layoutOf,
  mediumFont,
  PAPER,
  scaledFront,
  titleBox,
  titleFont,
  titleLines,
  type CardImage,
  type Layout,
  type Postcard,
} from './postcard'
import pinIcon from '../assets/postcard-pin.svg'

const MM_PER_IN = 25.4
const pageIn = (l: Layout) => ({ w: l.trimIn.w + (2 * BLEED_MM) / MM_PER_IN, h: l.trimIn.h + (2 * BLEED_MM) / MM_PER_IN })
// Output pixels per card pixel (300 DPI); same for both layouts.
const K = (4 * DPI) / 1247

function loadImage(src: string) {
  const img = new Image()
  img.src = src
  return img.decode().then(() => img)
}

// Baseline for a line of text laid out like CSS (glyph box centred in the line box).
function baseline(ctx: CanvasRenderingContext2D, top: number, lineHeight: number) {
  const m = ctx.measureText('Hg')
  const a = m.fontBoundingBoxAscent
  const d = m.fontBoundingBoxDescent
  return top + (lineHeight - (a + d)) / 2 + a
}

// Letter-spaced text, like CSS letter-spacing (space after every letter).
function trackedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number, align: 'left' | 'right') {
  const chars = [...text]
  const widths = chars.map((c) => ctx.measureText(c).width + tracking)
  let at = align === 'left' ? x : x - widths.reduce((a, b) => a + b, 0)
  ctx.textAlign = 'left'
  chars.forEach((c, i) => {
    ctx.fillText(c, at, y)
    at += widths[i]
  })
}

async function drawPhoto(ctx: CanvasRenderingContext2D, image: CardImage, box: Rect, tone?: { tone: Postcard['tone']; colour: boolean }) {
  const bitmap = await createImageBitmap(image.file)
  const crop = resolveCrop(image, box, true)
  const s = coverScale(image, box) * crop.zoom
  try {
    if (!tone) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(box.x, box.y, box.w, box.h)
      ctx.clip()
      ctx.drawImage(bitmap, box.x + crop.ox, box.y + crop.oy, image.width * s, image.height * s)
      ctx.restore()
      return
    }
    // Background: render the box at output size, then map each pixel through the tone curve.
    const off = document.createElement('canvas')
    off.width = Math.ceil(box.w * K)
    off.height = Math.ceil(box.h * K)
    const o = off.getContext('2d', { willReadFrequently: true })!
    o.imageSmoothingQuality = 'high'
    o.scale(off.width / box.w, off.height / box.h)
    o.drawImage(bitmap, crop.ox, crop.oy, image.width * s, image.height * s)
    const data = o.getImageData(0, 0, off.width, off.height)
    applyTone(data.data, tone.tone, tone.colour)
    o.putImageData(data, 0, 0)
    ctx.drawImage(off, box.x, box.y, box.w, box.h)
  } finally {
    bitmap.close()
  }
}

async function renderPostcard(card: Postcard, iconSrc: string): Promise<{ blob: Blob; width: number; height: number }> {
  await Promise.all([document.fonts.load(titleFont(card.title.size)), document.fonts.load(mediumFont(30))])
  const [icon, pin] = await Promise.all([loadImage(iconSrc), loadImage(pinIcon)])

  const canvas = document.createElement('canvas')
  const l = layoutOf(card)
  const page = pageIn(l)
  canvas.width = Math.round(page.w * DPI)
  canvas.height = Math.round(page.h * DPI)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  // Card coordinates from here on, with the trim edge at the bleed offset.
  const bleedPx = (BLEED_MM / MM_PER_IN) * DPI
  ctx.translate(bleedPx, bleedPx)
  ctx.scale(K, K)

  const front = frontBox(l, card.frontScale)
  const frontImage = scaledFront(card)
  if (card.back) await drawPhoto(ctx, card.back, l.back, { tone: card.tone, colour: card.backColour })
  if (frontImage) await drawPhoto(ctx, frontImage, front)
  const iconAt = iconPosition(l, card.iconCorner, front)
  ctx.drawImage(icon, iconAt.x, iconAt.y, l.iconSize, l.iconSize)

  ctx.fillStyle = '#FFFFFF'
  // Location chip
  const place = card.place.text.trim()
  if (place) {
    ctx.font = mediumFont(CHIP.fontSize)
    const w = CHIP.icon + CHIP.gap + ctx.measureText(place).width
    const box = chipBox(l, front)
    const left = card.place.side === 'left' ? box.x + l.chipInset : box.x + box.w - l.chipInset - w
    const top = box.y + box.h - l.chipInset - CHIP.lineHeight
    ctx.drawImage(pin, left, top + (CHIP.lineHeight - CHIP.icon) / 2, CHIP.icon, CHIP.icon)
    ctx.textAlign = 'left'
    ctx.fillText(place, left + CHIP.icon + CHIP.gap, baseline(ctx, top, CHIP.lineHeight))
  }

  // Title
  if (card.title.text.trim()) {
    const { size, align } = card.title
    ctx.font = titleFont(size)
    const box = titleBox(l, card.title)
    const lh = size * l.title.lineHeight
    ctx.textAlign = align
    const x = align === 'left' ? box.left : align === 'center' ? box.left + box.w / 2 : box.left + box.w
    titleLines(card.title.text).forEach((line, i) => ctx.fillText(line, x, baseline(ctx, box.top + i * lh, lh)))
  }

  // Year and city
  ctx.font = mediumFont(FOOTER.fontSize)
  ctx.fillStyle = FOOTER.color
  ctx.globalAlpha = FOOTER.opacity
  const y = baseline(ctx, l.footer.y, FOOTER.height)
  if (card.year.trim()) trackedText(ctx, card.year.trim(), l.footer.yearX, y, FOOTER.tracking, 'left')
  if (card.location.trim()) trackedText(ctx, card.location.trim().toUpperCase(), l.footer.locationRight, y, FOOTER.tracking, 'right')
  ctx.globalAlpha = 1

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/jpeg', 0.95),
  )
  return { blob, width: canvas.width, height: canvas.height }
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .slice(0, 40)

// Renders the postcard and hands over a print-ready PDF (4×6 or 6×4 in + 2.5 mm bleed, 300 DPI).
export async function exportPostcard(card: Postcard, iconSrc: string): Promise<boolean> {
  const { blob, width, height } = await renderPostcard(card, iconSrc)
  const pdf = buildPdf([
    {
      jpeg: new Uint8Array(await blob.arrayBuffer()),
      width,
      height,
      pageW: pageIn(layoutOf(card)).w * 72,
      pageH: pageIn(layoutOf(card)).h * 72,
      bleed: (BLEED_MM / MM_PER_IN) * 72,
    },
  ])
  const name = slug(card.title.text || card.place.text || card.location) || 'postcard'
  const file = new File([pdf as BlobPart], `chromate-postcard-${name}.pdf`, { type: 'application/pdf' })
  return shareOrDownload([file])
}
