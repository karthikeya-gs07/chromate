import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import PhotoBox from './PhotoBox'
import ToneCanvas from './ToneCanvas'
import type { Crop } from '../lib/formats'
import { resolveCrop } from '../lib/crop'
import { textWidth } from '../lib/text'
import {
  CHIP,
  chipBox,
  clampTitle,
  FOOTER,
  frontBox,
  iconPosition,
  layoutOf,
  mediumFont,
  PAPER,
  scaleCrop,
  scaledFront,
  type CardImage,
  type Postcard,
} from '../lib/postcard'
import type { Rect } from '../lib/templates'
import pinIcon from '../assets/postcard-pin.svg'

export type PostcardField = 'title' | 'place' | 'year' | 'location'

type Props = {
  card: Postcard
  iconSrc: string
  // Field being typed into: outlined, and the photos are locked.
  activeField: PostcardField | null
  onBackCrop: (crop: Crop | null) => void
  onFrontCrop: (crop: Crop | null) => void
  onPickBack: () => void
  onPickFront: () => void
  onTitleMove: (title: Postcard['title']) => void
  onFieldTap: (field: PostcardField) => void
}

const noImage = { file: null, url: '', width: 1, height: 1 }
const outline = 'outline-[6px] outline-offset-[12px] outline-white/80 outline-dashed'

// Postcard editor canvas: the card at its real (Figma) pixel size, scaled to the container width.
export default function PostcardView({
  card,
  iconSrc,
  activeField,
  onBackCrop,
  onFrontCrop,
  onPickBack,
  onPickFront,
  onTitleMove,
  onFieldTap,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  const locked = activeField !== null
  const l = layoutOf(card)
  const CARD = l.card
  const BACK = l.back
  const front = frontBox(l, card.frontScale)

  useLayoutEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / CARD.w))
    ro.observe(el)
    return () => ro.disconnect()
  }, [CARD.w])

  // Title drag: moves the block; a tap (no movement) opens it for typing.
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; start: Postcard['title'] } | null>(null)
  const title = card.title
  const hasTitle = title.text.trim() !== ''

  function titleDown(e: React.PointerEvent<HTMLDivElement>) {
    if (locked) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, start: title }
  }
  function titleMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId || scale === 0) return
    const dx = (e.clientX - d.x) / scale
    const dy = (e.clientY - d.y) / scale
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return
    d.moved = true
    onTitleMove(clampTitle(l, { ...d.start, x: d.start.x + dx, y: d.start.y + dy }))
  }
  function titleUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    drag.current = null
    if (d && d.id === e.pointerId && !d.moved) onFieldTap('title')
  }

  const photo = (image: CardImage | null, box: Rect, which: 'back' | 'front') => {
    const isBack = which === 'back'
    const label = isBack ? 'Background photo' : 'Photo'
    return (
      <PhotoBox
        box={box}
        photo={image ?? noImage}
        crop={image ? resolveCrop(image, box, true) : { zoom: 1, ox: 0, oy: 0 }}
        free
        // Gaps show what the PDF shows: paper behind the background, the background behind the photo.
        fill={image ? (isBack ? PAPER : 'transparent') : undefined}
        label={label}
        movable={!locked && image !== null}
        // The colour photo's crop is stored at size 1.
        onCropChange={isBack ? onBackCrop : (c) => onFrontCrop(scaleCrop(c, 1 / card.frontScale))}
        onReset={() => (isBack ? onBackCrop(null) : onFrontCrop(null))}
        renderImage={isBack && image ? (style) => <ToneCanvas url={image.url} tone={card.tone} colour={card.backColour} label={label} style={style} /> : undefined}
        empty={
          <button
            type="button"
            onClick={isBack ? onPickBack : onPickFront}
            aria-label={isBack ? 'Add the background' : undefined}
            className={`flex size-full cursor-pointer flex-col items-center justify-center gap-8 text-white ${isBack ? '' : 'bg-black/20'}`}
          >
            {!isBack && (
              <svg width="120" height="120" viewBox="0 0 106 106" fill="none" aria-hidden>
                <path d="M35.3333 53H53M53 53H70.6667M53 53V35.3333M53 53V70.6667" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <circle cx="53" cy="53" r="44.1667" stroke="currentColor" strokeWidth="2" />
              </svg>
            )}
            {!isBack && <span className="text-[48px] leading-none">Tap to add a photo</span>}
          </button>
        }
      />
    )
  }

  const hit = (field: PostcardField, style: React.CSSProperties, children?: ReactNode) => (
    <button
      type="button"
      aria-label={`Edit ${field}`}
      disabled={locked}
      onClick={() => onFieldTap(field)}
      className="absolute cursor-text"
      style={style}
    >
      {children}
    </button>
  )

  const chipIn = chipBox(l, front)
  const inset = l.chipInset
  const chipTop = chipIn.y + chipIn.h - inset - CHIP.lineHeight
  const placeText = card.place.text.trim()
  const chipHitW = CHIP.icon + CHIP.gap + textWidth(placeText || 'Place', mediumFont(CHIP.fontSize)) + inset * 2
  const icon = iconPosition(l, card.iconCorner, front)

  return (
    <div ref={wrapRef} className="relative w-full overflow-hidden" style={{ aspectRatio: `${CARD.w} / ${CARD.h}` }}>
      {scale > 0 && (
        <div
          className="absolute top-0 left-0 origin-top-left font-[Nohemi] select-none"
          style={{ width: CARD.w, height: CARD.h, background: PAPER, transform: `scale(${scale})` }}
        >
          {photo(card.back, BACK, 'back')}
          {photo(scaledFront(card), front, 'front')}

          <img
            src={iconSrc}
            alt=""
            className="pointer-events-none absolute"
            style={{ left: icon.x, top: icon.y, width: l.iconSize, height: l.iconSize }}
          />

          {/* Location chip */}
          <div
            className={`pointer-events-none absolute flex items-center whitespace-pre text-white ${activeField === 'place' ? outline : ''}`}
            style={{
              top: chipTop,
              height: CHIP.lineHeight,
              gap: CHIP.gap,
              fontSize: CHIP.fontSize,
              lineHeight: `${CHIP.lineHeight}px`,
              fontWeight: 500,
              ...(card.place.side === 'left'
                ? { left: chipIn.x + inset }
                : { right: CARD.w - (chipIn.x + chipIn.w - inset) }),
              opacity: placeText ? 1 : 0.5,
            }}
          >
            <img src={pinIcon} alt="" width={CHIP.icon} height={CHIP.icon} />
            {placeText || 'Place'}
          </div>
          {(l.chipIn === 'front' ? card.front : card.back) &&
            hit('place', {
              // Just around the chip, so the rest of the photo can still be dragged.
              top: chipTop - 30,
              height: CHIP.lineHeight + 30 + inset,
              width: chipHitW,
              ...(card.place.side === 'left' ? { left: chipIn.x } : { left: chipIn.x + chipIn.w - chipHitW }),
            })}

          {/* Year and city */}
          {(['year', 'location'] as const).map((field) => {
            const value = (field === 'year' ? card.year : card.location).trim()
            const left = field === 'year'
            return (
              <div
                key={field}
                className={`pointer-events-none absolute whitespace-pre ${left ? '' : 'uppercase'} ${activeField === field ? outline : ''}`}
                style={{
                  top: l.footer.y,
                  height: FOOTER.height,
                  lineHeight: `${FOOTER.height}px`,
                  fontSize: FOOTER.fontSize,
                  fontWeight: 500,
                  letterSpacing: FOOTER.tracking,
                  color: FOOTER.color,
                  opacity: value ? FOOTER.opacity : 0.45,
                  ...(left ? { left: l.footer.yearX } : { right: CARD.w - l.footer.locationRight }),
                }}
              >
                {value || (left ? 'Year' : 'City, Country')}
              </div>
            )
          })}
          {hit('year', { left: 0, top: BACK.y + BACK.h, width: CARD.w / 2, height: CARD.h - BACK.y - BACK.h })}
          {hit('location', { left: CARD.w / 2, top: BACK.y + BACK.h, width: CARD.w / 2, height: CARD.h - BACK.y - BACK.h })}

          {/* Title: drag to move, tap to type */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Edit title"
            onKeyDown={(e) => e.key === 'Enter' && onFieldTap('title')}
            onPointerDown={titleDown}
            onPointerMove={titleMove}
            onPointerUp={titleUp}
            onPointerCancel={() => (drag.current = null)}
            className={`absolute cursor-grab whitespace-pre text-white ${activeField === 'title' ? outline : ''}`}
            style={{
              top: title.y,
              ...(title.align === 'left'
                ? { left: title.x }
                : title.align === 'right'
                  ? { right: CARD.w - title.x }
                  : { left: title.x, transform: 'translateX(-50%)' }),
              textAlign: title.align,
              fontSize: title.size,
              lineHeight: l.title.lineHeight,
              fontWeight: 700,
              opacity: hasTitle ? 1 : 0.5,
              touchAction: 'none',
            }}
          >
            {hasTitle ? title.text : 'Title'}
          </div>
        </div>
      )}
    </div>
  )
}
