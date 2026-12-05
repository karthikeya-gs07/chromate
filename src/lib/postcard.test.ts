import { describe, expect, it } from 'vitest'
import { anchorFor, applyTone, BLEED, CORNERS, FRONT_SCALE_MIN, frontBox, frontScaleMax, iconPosition, LAYOUTS, NO_TONE, scaleCrop, toneLut } from './postcard'
import { buildPdf } from './pdf'

describe('postcard layouts', () => {
  for (const o of ['portrait', 'landscape'] as const) {
    const l = LAYOUTS[o]
    it(`${o}: is 4×6 (2:3) with a 2.5 mm bleed`, () => {
      expect(Math.max(l.card.w, l.card.h) / Math.min(l.card.w, l.card.h)).toBeCloseTo(1.5)
      expect((BLEED / Math.min(l.card.w, l.card.h)) * 4 * 25.4).toBeCloseTo(2.5)
      expect(l.card.w / l.card.h).toBeCloseTo(l.trimIn.w / l.trimIn.h)
    })

    it(`${o}: keeps photos, icon and footer inside the card at every photo size`, () => {
      const inside = (x: number, y: number, w: number, h: number) =>
        expect(x >= 0 && y >= 0 && x + w <= l.card.w + 0.01 && y + h <= l.card.h + 0.01).toBe(true)
      inside(l.back.x, l.back.y, l.back.w, l.back.h)
      for (const scale of [FRONT_SCALE_MIN, 1, frontScaleMax(l)]) {
        const f = frontBox(l, scale)
        inside(f.x, f.y, f.w, f.h)
        // Centred on the background.
        expect(f.x + f.w / 2).toBeCloseTo(l.back.x + l.back.w / 2)
        expect(f.y + f.h / 2).toBeCloseTo(l.back.y + l.back.h / 2)
        for (const c of CORNERS) inside(iconPosition(l, c, f).x, iconPosition(l, c, f).y, l.iconSize, l.iconSize)
      }
      expect(l.footer.y).toBeGreaterThan(l.back.y + l.back.h)
    })
  }

  it('matches Figma at size 1', () => {
    const p = LAYOUTS.portrait
    const pi = iconPosition(p, 'top-right', frontBox(p, 1))
    expect(pi.x).toBeCloseTo(1001.7, -1)
    expect(pi.y).toBeCloseTo(184.2, -1)
    const ls = LAYOUTS.landscape
    const f = frontBox(ls, 1)
    expect(f.y).toBeCloseTo(146)
    expect(iconPosition(ls, 'top-right', f).y).toBeCloseTo(93)
  })

  it('scales the colour photo crop with its size', () => {
    expect(scaleCrop({ zoom: 2, ox: -10, oy: 4 }, 1.5)).toEqual({ zoom: 2, ox: -15, oy: 6 })
  })

  it('converts the title anchor when the alignment changes', () => {
    expect(anchorFor('left', 100, 400)).toBe(100)
    expect(anchorFor('center', 100, 400)).toBe(300)
    expect(anchorFor('right', 100, 400)).toBe(500)
  })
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
