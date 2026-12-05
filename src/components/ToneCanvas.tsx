import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { applyTone, lumaOf, type Tone } from '../lib/postcard'

// Preview of the background photo, black and white or colour, with the tone sliders applied.
// Works on a downscaled copy (long side ≤ 1600 px) so slider moves stay smooth.
const PREVIEW_MAX = 1600

type Props = { url: string; tone: Tone; colour: boolean; label: string; style: CSSProperties }

export default function ToneCanvas({ url, tone, colour, label, style }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [source, setSource] = useState<{ url: string; luma: Uint8Array; pixels: Uint8ClampedArray; width: number; height: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    const img = new Image()
    img.src = url
    img
      .decode()
      .then(() => {
        if (cancelled) return
        const k = Math.min(1, PREVIEW_MAX / Math.max(img.naturalWidth, img.naturalHeight))
        const w = Math.max(1, Math.round(img.naturalWidth * k))
        const h = Math.max(1, Math.round(img.naturalHeight * k))
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const ctx = c.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0, w, h)
        const { data } = ctx.getImageData(0, 0, w, h)
        setSource({ url, luma: lumaOf(data), pixels: data, width: w, height: h })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [url])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !source) return
    const { width, height, pixels, luma } = source
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    // Work on a copy: the original pixels are needed for the next slider move.
    const out = new ImageData(new Uint8ClampedArray(pixels), width, height)
    applyTone(out.data, tone, colour, luma)
    canvas.getContext('2d')!.putImageData(out, 0, 0)
  }, [source, tone, colour])

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className="absolute top-0 left-0 origin-top-left select-none"
      style={{ ...style, visibility: source?.url === url ? 'visible' : 'hidden' }}
    />
  )
}
