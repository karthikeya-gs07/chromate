// Custom postcard icon from an Iconoir SVG link (or pasted <svg> code), recoloured white.

const BAD_TAGS = ['script', 'foreignObject', 'iframe', 'image', 'use', 'a', 'style']

// Keeps only drawing markup: no scripts, event handlers or external references.
export function cleanSvg(source: string): string {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
  const svg = doc.documentElement
  if (svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('Not an SVG')

  for (const tag of BAD_TAGS) svg.querySelectorAll(tag).forEach((el) => el.remove())
  for (const el of [svg, ...svg.querySelectorAll('*')]) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim().toLowerCase()
      if (name.startsWith('on') || name.endsWith('href') || name === 'style' || (value.startsWith('url(') && !value.startsWith('url(#'))) {
        el.removeAttribute(attr.name)
      }
    }
    // White strokes/fills; "none" stays.
    for (const name of ['stroke', 'fill', 'color']) {
      const v = el.getAttribute(name)
      if (v && v !== 'none' && !v.startsWith('url(#')) el.setAttribute(name, '#FFFFFF')
    }
  }
  if (!svg.getAttribute('viewBox')) {
    const w = parseFloat(svg.getAttribute('width') ?? '24')
    const h = parseFloat(svg.getAttribute('height') ?? '24')
    svg.setAttribute('viewBox', `0 0 ${w || 24} ${h || 24}`)
  }
  svg.setAttribute('color', '#FFFFFF')
  svg.setAttribute('width', '108')
  svg.setAttribute('height', '108')
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  return new XMLSerializer().serializeToString(svg)
}

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

// Accepts an https link to an .svg, or the SVG code itself. Returns a data URL.
export async function loadIcon(input: string): Promise<string> {
  const text = input.trim()
  if (text.startsWith('<')) return svgDataUrl(cleanSvg(text))
  const url = new URL(text)
  if (url.protocol !== 'https:') throw new Error('Use an https link')
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const body = await res.text()
  if (body.length > 200_000) throw new Error('Too large')
  return svgDataUrl(cleanSvg(body))
}
