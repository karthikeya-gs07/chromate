import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import PlusGrid from '../components/PlusGrid'
import GlassButton from '../components/GlassButton'
import PostcardView, { type PostcardField } from '../components/PostcardView'
import useApp from '../hooks/useApp'
import { AdjustIcon, AlignIcon, BackgroundIcon, CornerIcon, OrientationIcon, PhotoIcon, StickerIcon } from '../components/icons'
import useLeaveWarning from '../hooks/useLeaveWarning'
import useVisualViewport from '../hooks/useVisualViewport'
import backIcon from '../assets/back.svg'
import downloadIcon from '../assets/download.svg'
import portraitIcon from '../assets/postcard-icon.svg'
import landscapeIcon from '../assets/postcard-icon-landscape.svg'
import { pickImages } from '../lib/pickImages'
import { readImage } from '../lib/photos'
import { loadIcon } from '../lib/svgIcon'
import {
  anchorFor,
  clampTitle,
  defaultTitle,
  FRONT_SCALE_MIN,
  frontScaleMax,
  layoutOf,
  LAYOUTS,
  type Orientation,
  CORNERS,
  emptyPostcard,
  mediumFont,
  NO_TONE,
  titleBox,
  titleFont,
  TITLE_SIZE,
  type CardImage,
  type Postcard,
  type TextAlign,
  type Tone,
} from '../lib/postcard'

type Props = { onBack: () => void }
type Panel = 'tools' | 'adjust' | 'icon' | 'photo'

// Figma's icon for each layout, until a custom one is set.
const DEFAULT_ICON: Record<Orientation, string> = { portrait: portraitIcon, landscape: landscapeIcon }

// Custom icon stays for the rest of the session, so a series of postcards can share it.
let sessionIcon: string | null = null

const pill =
  'flex h-11 cursor-pointer items-center justify-center rounded-full border border-card-border bg-card-fill px-2 text-sm text-cream transition-transform active:scale-95 disabled:cursor-default disabled:opacity-40'
const field = 'h-12 w-full rounded-2xl border border-card-border bg-card-fill px-4 text-base text-cream outline-none placeholder:text-sand/60 focus:border-cream/60'

const TONES: { key: keyof Tone; label: string }[] = [
  { key: 'exposure', label: 'Exposure' },
  { key: 'shadows', label: 'Shadows' },
  { key: 'highlights', label: 'Highlights' },
]

type Option<T> = { value: T; label: string; icon?: ReactNode }

// Pill switch. Options with an icon show just the icon (label becomes the accessible name).
function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full border border-card-border bg-card-fill p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.icon ? o.label : undefined}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => onChange(o.value)}
          className={`flex h-9 flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-sm text-cream transition-colors ${value === o.value ? 'bg-cream/15' : 'opacity-50'}`}
        >
          {o.icon ?? o.label}
        </button>
      ))}
    </div>
  )
}

// Toolbar button: icon over a short label.
function Tool({ label, aria, icon, onClick, disabled }: { label: string; aria: string; icon: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={aria}
      onClick={onClick}
      disabled={disabled}
      className="flex h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-card-border bg-card-fill text-[11px] text-cream transition-transform min-[360px]:text-xs active:scale-95 disabled:cursor-default disabled:opacity-40"
    >
      {icon}
      {label}
    </button>
  )
}

function Slider({ label, value, min, max, unit = '', onChange }: { label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-22 shrink-0 text-sm text-sand">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-11 min-w-0 flex-1 cursor-pointer accent-cream"
      />
      <span className="w-9 shrink-0 text-right text-sm text-cream tabular-nums">{Math.round(value)}{unit}</span>
    </label>
  )
}

// Postcard: black-and-white background + colour photo, title, place, year and city → print PDF.
export default function PostcardEditor({ onBack }: Props) {
  const { showToast } = useApp()
  const [card, setCard] = useState<Postcard>(emptyPostcard)
  const [customIcon, setCustomIcon] = useState(sessionIcon)
  const iconSrc = customIcon ?? DEFAULT_ICON[card.orientation]
  const l = layoutOf(card)
  const [panel, setPanel] = useState<Panel>('tools')
  const [active, setActive] = useState<PostcardField | null>(null)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [iconInput, setIconInput] = useState('')
  const [iconBusy, setIconBusy] = useState(false)
  const [, setFontsReady] = useState(0)
  const [iconFocus, setIconFocus] = useState(false)
  const typing = active !== null || (panel === 'icon' && iconFocus)
  const viewport = useVisualViewport(typing)

  const unsaved = dirty && (card.back !== null || card.front !== null)
  useLeaveWarning(unsaved)

  // Text widths (title drag limits) need Nohemi loaded.
  useEffect(() => {
    Promise.all([document.fonts.load(titleFont(100)), document.fonts.load(mediumFont(30))]).then(() => setFontsReady((n) => n + 1))
  }, [])

  // This screen owns the photos' object URLs.
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  function update(patch: Partial<Postcard> | ((c: Postcard) => Partial<Postcard>)) {
    setCard((c) => ({ ...c, ...(typeof patch === 'function' ? patch(c) : patch) }))
    setDirty(true)
  }

  async function pick(which: 'back' | 'front') {
    const [file] = await pickImages({ multiple: false })
    if (!file) return
    try {
      const img = await readImage(file)
      urls.current.push(img.url)
      const image: CardImage = { ...img, crop: null }
      update((c) => {
        const old = c[which]
        if (old) URL.revokeObjectURL(old.url)
        return { [which]: image }
      })
    } catch {
      showToast("Couldn't open that photo. Try another one.")
    }
  }

  function setTitle(next: Partial<Postcard['title']>) {
    update((c) => {
      const t = { ...c.title, ...next }
      return { title: clampTitle(layoutOf(c), t) }
    })
  }

  function setAlign(align: TextAlign) {
    const box = titleBox(l, card.title, card.title.text || 'Title')
    setTitle({ align, x: anchorFor(align, box.left, box.w) })
  }

  // Same photos and text in the other layout; positions go back to that layout's defaults.
  function setOrientation(orientation: Orientation) {
    if (orientation === card.orientation) return
    update((c) => {
      const title = defaultTitle(orientation)
      return {
        orientation,
        title: { ...title, text: c.title.text },
        back: c.back && { ...c.back, crop: null },
        front: c.front && { ...c.front, crop: null },
        frontScale: Math.min(c.frontScale, frontScaleMax(LAYOUTS[orientation])),
      }
    })
  }

  async function applyIcon() {
    if (!iconInput.trim()) return
    setIconBusy(true)
    try {
      const src = await loadIcon(iconInput)
      sessionIcon = src
      setCustomIcon(src)
      setDirty(true)
      setIconInput('')
      setPanel('tools')
      showToast('Icon updated')
    } catch {
      showToast("Couldn't load that icon. Check the link.")
    } finally {
      setIconBusy(false)
    }
  }

  async function download() {
    setBusy(true)
    try {
      const { exportPostcard } = await import('../lib/exportPostcard')
      if (await exportPostcard(card, iconSrc)) {
        setDirty(false)
        showToast('Downloaded')
      }
    } catch {
      showToast("Couldn't download. Try again.")
    } finally {
      setBusy(false)
    }
  }

  function back() {
    if (unsaved && !window.confirm("This postcard isn't downloaded yet. Go back anyway?")) return
    onBack()
  }

  // Card size: fit the stage.
  const stageRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setStage({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(stageRef.current!)
    return () => ro.disconnect()
  }, [])
  const cardWidth = Math.floor(Math.min(stage.w, (stage.h * l.card.w) / l.card.h))

  const done = (
    <button
      type="button"
      onClick={() => {
        setActive(null)
        setPanel('tools')
      }}
      className="h-11 shrink-0 cursor-pointer rounded-full bg-cream px-5 text-base text-black"
    >
      Done
    </button>
  )

  let controls: ReactNode
  if (active === 'title') {
    controls = (
      <>
        <div className="flex items-start gap-2">
          <textarea
            autoFocus
            rows={2}
            value={card.title.text}
            maxLength={80}
            placeholder="Title (new line with return)"
            aria-label="Title"
            onChange={(e) => setTitle({ text: e.target.value })}
            className={`${field} h-auto resize-none py-3 leading-tight`}
          />
          {done}
        </div>
        <Slider label="Size" value={card.title.size} min={TITLE_SIZE.min} max={TITLE_SIZE.max} onChange={(size) => setTitle({ size })} />
        <Segmented
          label="Title alignment"
          value={card.title.align}
          options={[
            { value: 'left', label: 'Align left', icon: <AlignIcon align="left" /> },
            { value: 'center', label: 'Align centre', icon: <AlignIcon align="center" /> },
            { value: 'right', label: 'Align right', icon: <AlignIcon align="right" /> },
          ]}
          onChange={setAlign}
        />
      </>
    )
  } else if (active === 'place') {
    controls = (
      <>
        <div className="flex items-center gap-2">
          <input
            autoFocus
            value={card.place.text}
            maxLength={40}
            placeholder="Place, e.g. Au Petit Bois Vert"
            aria-label="Place"
            onChange={(e) => update((c) => ({ place: { ...c.place, text: e.target.value } }))}
            onKeyDown={(e) => e.key === 'Enter' && setActive(null)}
            className={field}
          />
          {done}
        </div>
        <Segmented
          label="Place position"
          value={card.place.side}
          options={[
            { value: 'left', label: 'Place bottom left', icon: <CornerIcon corner="bottom-left" /> },
            { value: 'right', label: 'Place bottom right', icon: <CornerIcon corner="bottom-right" /> },
          ]}
          onChange={(side) => update((c) => ({ place: { ...c.place, side } }))}
        />
      </>
    )
  } else if (active === 'year' || active === 'location') {
    const isYear = active === 'year'
    controls = (
      <div className="flex items-center gap-2">
        <input
          key={active}
          autoFocus
          value={isYear ? card.year : card.location}
          maxLength={isYear ? 12 : 40}
          inputMode={isYear ? 'numeric' : 'text'}
          placeholder={isYear ? 'Year, e.g. 2023' : 'City, e.g. Strasbourg, France'}
          aria-label={isYear ? 'Year' : 'City'}
          onChange={(e) => update(isYear ? { year: e.target.value } : { location: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && setActive(null)}
          className={field}
        />
        {done}
      </div>
    )
  } else if (panel === 'adjust') {
    controls = (
      <>
        <div className="flex items-center justify-between">
          <span className="text-base text-cream">Adjust background</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => update({ tone: NO_TONE })} className={pill}>
              Reset
            </button>
            {done}
          </div>
        </div>
        <Segmented
          label="Background colour"
          value={card.backColour ? 'colour' : 'bw'}
          options={[
            { value: 'bw', label: 'Black & white' },
            { value: 'colour', label: 'Colour' },
          ]}
          onChange={(v) => update({ backColour: v === 'colour' })}
        />
        {TONES.map(({ key, label }) => (
          <Slider key={key} label={label} value={card.tone[key]} min={-100} max={100} onChange={(v) => update((c) => ({ tone: { ...c.tone, [key]: v } }))} />
        ))}
      </>
    )
  } else if (panel === 'photo') {
    const max = frontScaleMax(l)
    controls = (
      <>
        <div className="flex items-center justify-between">
          <span className="text-base text-cream">Photo</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => pick('front')} className={pill}>
              Change photo
            </button>
            {done}
          </div>
        </div>
        <Slider
          label="Size"
          value={card.frontScale * 100}
          min={FRONT_SCALE_MIN * 100}
          max={Math.floor(max * 100)}
          unit="%"
          onChange={(v) => update({ frontScale: Math.min(v / 100, max) })}
        />
        <button type="button" onClick={() => update({ frontScale: 1 })} disabled={card.frontScale === 1} className={pill}>
          Original size
        </button>
      </>
    )
  } else if (panel === 'icon') {
    controls = (
      <>
        {!iconFocus && (
          <Segmented
            label="Icon corner"
            value={card.iconCorner}
            options={CORNERS.map((corner) => ({ value: corner, label: `Icon ${corner.replace('-', ' ')}`, icon: <CornerIcon corner={corner} /> }))}
            onChange={(iconCorner) => update({ iconCorner })}
          />
        )}
        <div className="flex items-center gap-2">
          <input
            value={iconInput}
            onFocus={() => setIconFocus(true)}
            onBlur={() => setIconFocus(false)}
            placeholder="Iconoir SVG link or code"
            aria-label="Icon SVG link"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => setIconInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyIcon()}
            className={field}
          />
          {done}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={applyIcon} disabled={iconBusy || !iconInput.trim()} className={pill}>
            {iconBusy ? 'Loading…' : 'Use icon'}
          </button>
          <button
            type="button"
            disabled={customIcon === null}
            onClick={() => {
              sessionIcon = null
              setCustomIcon(null)
              setDirty(true)
            }}
            className={pill}
          >
            Default icon
          </button>
        </div>
      </>
    )
  } else {
    controls = (
      <>
        <div className="grid grid-cols-4 gap-1.5">
          <Tool label="Background" aria="Change background photo" icon={<BackgroundIcon />} onClick={() => pick('back')} />
          <Tool label="Photo" aria="Photo: change or resize" icon={<PhotoIcon />} onClick={() => (card.front ? setPanel('photo') : pick('front'))} />
          <Tool label="Adjust BG" aria="Adjust background" icon={<AdjustIcon />} onClick={() => setPanel('adjust')} disabled={!card.back} />
          <Tool label="Icon" aria="Icon" icon={<StickerIcon />} onClick={() => setPanel('icon')} />
        </div>
        <GlassButton onClick={download} disabled={!card.back || !card.front || busy} className="flex h-16 items-center justify-center gap-2">
          <img src={downloadIcon} alt="" width={27} height={24} />
          <span className="text-lg leading-none text-cream">{busy ? 'Preparing…' : 'Download PDF'}</span>
        </GlassButton>
      </>
    )
  }

  return (
    <main
      className={`flex flex-col overflow-hidden bg-black ${viewport ? 'fixed inset-x-0' : 'relative h-dvh'}`}
      style={viewport ? { top: viewport.top, height: viewport.height } : undefined}
    >
      <PlusGrid className="absolute" />

      {!typing && (
        <header className="relative z-10 flex items-center justify-between px-[30px] pt-[calc(env(safe-area-inset-top)+26px)]">
          <button type="button" onClick={back} className="-m-2.5 flex min-h-11 cursor-pointer items-center gap-[15px] p-2.5">
            <img src={backIcon} alt="" width={24} height={24} />
            <span className="text-xl leading-[0.85] text-cream">Back</span>
          </button>
          <div className="w-[104px]">
            <Segmented
              label="Orientation"
              value={card.orientation}
              options={[
                { value: 'portrait', label: 'Portrait, 4 x 6 in', icon: <OrientationIcon orientation="portrait" /> },
                { value: 'landscape', label: 'Landscape, 6 x 4 in', icon: <OrientationIcon orientation="landscape" /> },
              ]}
              onChange={setOrientation}
            />
          </div>
        </header>
      )}

      <div
        ref={stageRef}
        className={`relative flex min-h-0 flex-1 justify-center px-4 pb-4 ${typing ? 'pt-[calc(env(safe-area-inset-top)+12px)]' : 'pt-5'}`}
      >
        {/* Photos and text: tap a gray box to add a photo, tap text to type, drag the title to move it */}
        <div className="self-center" style={{ width: cardWidth }}>
          <PostcardView
            card={card}
            iconSrc={iconSrc}
            activeField={active}
            onBackCrop={(crop) => update((c) => ({ back: c.back && { ...c.back, crop } }))}
            onFrontCrop={(crop) => update((c) => ({ front: c.front && { ...c.front, crop } }))}
            onPickBack={() => pick('back')}
            onPickFront={() => pick('front')}
            onTitleMove={(title) => update({ title })}
            onFieldTap={(f) => {
              setPanel('tools')
              setActive(f)
            }}
          />
        </div>
      </div>

      <div
        className={`relative flex flex-col gap-2.5 rounded-t-[35px] bg-black px-[13px] pt-3 ${typing ? 'pb-3' : 'pb-[calc(max(env(safe-area-inset-bottom),34px)+8px)]'}`}
      >
        {controls}
      </div>
    </main>
  )
}
