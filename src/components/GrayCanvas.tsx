import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { applyGray, lumaOf, toneLut, type Tone } from '../lib/postcard'

// Preview of a photo in black and white with the tone sliders applied.
// Works on a downscaled copy (long side ≤ 1600 px) so slider moves stay smooth.
const PREVIEW_MAX = 1600

type Props = { url: string; tone: Tone; label: string; style: CSSProperties }

export default function GrayCanvas({ url, tone, label, style }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [source, setSource] = useState<{ url: string; luma: Uint8Array; data: ImageData } | null>(null)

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
        const data = ctx.getImageData(0, 0, w, h)
        setSource({ url, luma: lumaOf(data.data), data })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [url])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !source) return
    const { data, luma } = source
    if (canvas.width !== data.width) canvas.width = data.width
    if (canvas.height !== data.height) canvas.height = data.height
    applyGray(luma, toneLut(tone), data.data)
    canvas.getContext('2d')!.putImageData(data, 0, 0)
  }, [source, tone])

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
