import { describe, expect, it } from 'vitest'
import { anchorFor, applyTone, CORNERS, iconPosition, BACK, BLEED, CARD, CHIP, FOOTER, FRONT, ICON, NO_TONE, toneLut } from './postcard'
import { buildPdf } from './pdf'

describe('postcard layout', () => {
  it('is 4×6 (2:3) with a 2.5 mm bleed', () => {
    expect(CARD.h / CARD.w).toBeCloseTo(1.5)
    expect((BLEED / CARD.w) * 4 * 25.4).toBeCloseTo(2.5)
  })

  it('keeps the photos, icon and text inside the card', () => {
    const inside = (x: number, y: number, w: number, h: number) =>
      expect(x >= 0 && y >= 0 && x + w <= CARD.w && y + h <= CARD.h).toBe(true)
    inside(BACK.x, BACK.y, BACK.w, BACK.h)
    inside(FRONT.x, FRONT.y, FRONT.w, FRONT.h)
    for (const c of CORNERS) inside(iconPosition(c).x, iconPosition(c).y, ICON.size, ICON.size)
    inside(FOOTER.yearX, FOOTER.y, 1, FOOTER.height)
    expect(FRONT.x > BACK.x && FRONT.y + FRONT.h < BACK.y + BACK.h - CHIP.inset - CHIP.lineHeight).toBe(true)
    expect(FOOTER.y).toBeGreaterThan(BACK.y + BACK.h)
  })

  it('converts the title anchor when the alignment changes', () => {
    expect(anchorFor('left', 100, 400)).toBe(100)
    expect(anchorFor('center', 100, 400)).toBe(300)
    expect(anchorFor('right', 100, 400)).toBe(500)
  })
})

it('matches Figma for the top-right icon and mirrors it for the others', () => {
  expect(iconPosition('top-right').x).toBeCloseTo(1001.7, 0)
  expect(iconPosition('top-right').y).toBeCloseTo(184.2, 0)
  const tl = iconPosition('top-left')
  const br = iconPosition('bottom-right')
  expect(tl.x + ICON.size / 2 - FRONT.x).toBeCloseTo(FRONT.x + FRONT.w - (iconPosition('top-right').x + ICON.size / 2))
  expect(br.y + ICON.size / 2 - (FRONT.y + FRONT.h)).toBeCloseTo(FRONT.y - (tl.y + ICON.size / 2))
})

describe('toneLut', () => {
  it('is the identity with the sliders at 0', () => {
    const lut = toneLut(NO_TONE)
    for (let i = 0; i < 256; i++) expect(Math.abs(lut[i] - i)).toBeLessThanOrEqual(1)
  })

  it('never inverts tones, at any slider extreme', () => {
    for (const v of [-100, 100]) {
      for (const tone of [{ ...NO_TONE, exposure: v }, { ...NO_TONE, shadows: v }, { ...NO_TONE, highlights: v }]) {
        const lut = toneLut(tone)
        for (let i = 1; i < 256; i++) expect(lut[i]).toBeGreaterThanOrEqual(lut[i - 1])
      }
    }
  })

  it('lifts darks with shadows and brightens with exposure', () => {
    expect(toneLut({ ...NO_TONE, shadows: 100 })[60]).toBeGreaterThan(60)
    expect(toneLut({ ...NO_TONE, highlights: -100 })[200]).toBeLessThan(200)
    expect(toneLut({ ...NO_TONE, exposure: 50 })[100]).toBeGreaterThan(100)
  })
})

describe('buildPdf', () => {
  it('writes a valid xref and the print boxes', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const bytes = buildPdf([{ jpeg, width: 1259, height: 1859, pageW: 302.17, pageH: 446.17, bleed: 7.087 }])
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/TrimBox [7.087 7.087 295.083 439.083]')
    const startxref = Number(text.match(/startxref\n(\d+)/)![1])
    expect(text.slice(startxref, startxref + 4)).toBe('xref')
    // Each xref entry points at its "N 0 obj".
    const entries = text.slice(startxref).split('\n').slice(3, 8)
    entries.forEach((e, i) => expect(text.slice(Number(e.slice(0, 10))).startsWith(`${i + 1} 0 obj`)).toBe(true))
  })
})

describe('applyTone', () => {
  const px = () => new Uint8ClampedArray([200, 100, 50, 255, 10, 20, 30, 255])

  it('keeps colour untouched with the sliders at 0', () => {
    const p = px()
    applyTone(p, NO_TONE, true)
    expect([...p]).toEqual([...px()])
  })

  it('keeps the hue when brightening in colour', () => {
    const p = px()
    applyTone(p, { ...NO_TONE, exposure: 30 }, true)
    expect(p[0]).toBeGreaterThan(200)
    expect(p[0] / p[1]).toBeCloseTo(2, 1)
  })

  it('makes grey pixels in black and white', () => {
    const p = px()
    applyTone(p, NO_TONE, false)
    expect(p[0]).toBe(p[1])
    expect(p[1]).toBe(p[2])
  })
})
