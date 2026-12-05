// Small inline icons in the app's line style (cream, 1.5 stroke).

export function BufferIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="7" y="3" width="11" height="15" rx="2" stroke="#FFF0C1" strokeOpacity="0.5" strokeWidth="1.5" />
      <rect x="4" y="6" width="11" height="15" rx="2" fill="#000" stroke="#FFF0C1" strokeWidth="1.5" />
    </svg>
  )
}

export function CloseIcon({ size = 10, strokeWidth = 1.5 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" fill="none" aria-hidden>
      <path d="M1 1L9 9M9 1L1 9" stroke="#FFF0C1" strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  )
}

export function TrashIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"
        stroke="#FFF0C1"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// ---- Postcard editor (24×24, cream, 1.5 stroke) ----

type IconProps = { size?: number }
const line = { stroke: '#FFF0C1', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function AlignIcon({ align, size = 20 }: IconProps & { align: 'left' | 'center' | 'right' }) {
  // Long, short, long, short lines lined up on one side (or centred).
  const rows: [number, number][] = [
    [6, 16],
    [10, 10],
    [14, 16],
    [18, 10],
  ]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      {rows.map(([y, w]) => {
        const x = align === 'left' ? 4 : align === 'right' ? 20 - w : 12 - w / 2
        return <path key={y} d={`M${x} ${y}H${x + w}`} {...line} />
      })}
    </svg>
  )
}

export function CornerIcon({ corner, size = 20 }: IconProps & { corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' }) {
  const x = corner.endsWith('left') ? 4 : 20
  const y = corner.startsWith('top') ? 4 : 20
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="1.5" {...line} strokeOpacity="0.5" />
      <circle cx={x} cy={y} r="3" fill="#FFF0C1" />
    </svg>
  )
}

export function BackgroundIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" {...line} />
      <path d="M3 16l5-5 4 4 3-3 6 6" {...line} />
      <circle cx="15.5" cy="8.5" r="1.5" {...line} />
    </svg>
  )
}

export function PhotoIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" {...line} strokeOpacity="0.5" />
      <rect x="7" y="7" width="10" height="10" rx="1" fill="#FFF0C1" fillOpacity="0.25" {...line} />
    </svg>
  )
}

export function AdjustIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" {...line} />
      <circle cx="15" cy="6" r="2" {...line} />
      <circle cx="9" cy="12" r="2" {...line} />
      <circle cx="17" cy="18" r="2" {...line} />
    </svg>
  )
}

export function StickerIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z" {...line} />
    </svg>
  )
}

export function OrientationIcon({ orientation, size = 20 }: IconProps & { orientation: 'portrait' | 'landscape' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      {orientation === 'portrait' ? <rect x="7" y="3" width="10" height="18" rx="1.5" {...line} /> : <rect x="3" y="7" width="18" height="10" rx="1.5" {...line} />}
    </svg>
  )
}
