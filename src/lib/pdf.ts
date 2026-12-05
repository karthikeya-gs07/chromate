// Minimal PDF writer: one full-page JPEG per page, with print boxes. No library needed.

export type PdfPage = {
  jpeg: Uint8Array
  // Image size in pixels.
  width: number
  height: number
  // Page size in points (1/72 in), including bleed.
  pageW: number
  pageH: number
  // Bleed on each side, in points: sets the TrimBox.
  bleed: number
}

const n = (v: number) => (Math.round(v * 1000) / 1000).toString()

export function buildPdf(pages: PdfPage[]): Uint8Array {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let size = 0
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? enc.encode(part) : part
    chunks.push(bytes)
    size += bytes.length
  }
  const object = (id: number, body: string, stream?: Uint8Array) => {
    offsets[id] = size
    push(`${id} 0 obj\n${body}\n`)
    if (stream) {
      push('stream\n')
      push(stream)
      push('\nendstream\n')
    }
    push('endobj\n')
  }

  // 1 = catalog, 2 = page tree, then 3 objects per page: page, contents, image.
  const pageId = (i: number) => 3 + i * 3
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] /Count ${pages.length} >>`)

  pages.forEach((p, i) => {
    const id = pageId(i)
    const media = `[0 0 ${n(p.pageW)} ${n(p.pageH)}]`
    const trim = `[${n(p.bleed)} ${n(p.bleed)} ${n(p.pageW - p.bleed)} ${n(p.pageH - p.bleed)}]`
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox ${media} /BleedBox ${media} /TrimBox ${trim} ` +
        `/Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    )
    const content = enc.encode(`q ${n(p.pageW)} 0 0 ${n(p.pageH)} 0 0 cm /Im0 Do Q`)
    object(id + 1, `<< /Length ${content.length} >>`, content)
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB ` +
        `/BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>`,
      p.jpeg,
    )
  })

  const count = 3 + pages.length * 3
  const xref = size
  let table = `xref\n0 ${count}\n0000000000 65535 f \n`
  for (let id = 1; id < count; id++) table += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  push(table)
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  const out = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}
