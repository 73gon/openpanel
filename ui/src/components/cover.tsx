import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Progress } from '@zonsh/ui'
import { BookIcon } from 'licht-icons/react'
import { cn } from '@/lib/utils'

/**
 * A book or series cover. Every cover has the same shape: 5:7, half a button's corner (a
 * book is a rectangle, just softened, like the controls beside it), its own fill and a hairline
 * edge. The image fades in once it has loaded; without one (or when it fails), the
 * fallback stands in — the title, or a book glyph.
 */
export function Cover({
  src,
  alt = '',
  loading = 'lazy',
  fallback,
  className,
  imgClassName,
  children,
}: {
  src?: string | null
  alt?: string
  loading?: 'lazy' | 'eager'
  fallback?: ReactNode
  className?: string
  imgClassName?: string
  /** Overlays laid over the art: a progress bar, a selection mark. */
  children?: ReactNode
}) {
  const ref = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    // A cached image can finish before React attaches onLoad.
    const img = ref.current
    setLoaded(!!img && img.complete && img.naturalWidth > 0)
  }, [src])

  return (
    <div
      className={cn(
        'relative aspect-[5/7] overflow-hidden rounded-[calc(var(--radius-button)/2)] border border-border bg-control-surface',
        className,
      )}
    >
      {src && !failed ? (
        <img
          ref={ref}
          src={src}
          alt={alt}
          loading={loading}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            'size-full object-cover transition-[opacity,scale] duration-(--duration) ease-(--ease)',
            loaded ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      ) : (
        <div className="flex size-full items-center justify-center p-3 text-center text-sm text-balance text-muted-foreground">
          {fallback ?? <BookIcon className="size-6 opacity-50" aria-hidden />}
        </div>
      )}
      {/* The marks wait for the art: a progress line under an empty box is a hole. */}
      {(loaded || failed || !src) && children}
    </div>
  )
}

/**
 * How much of a book or series is read, drawn as the cover's bottom edge: a 3px line across the
 * whole width, in the info ink while under way and the success ink once finished, over a dark
 * track so it reads on any art.
 */
export function CoverProgress({
  value,
  label,
}: {
  /** 0–100. */
  value: number
  /** Read out; without it the line is decoration (the caption says the same). */
  label?: string
}) {
  const done = value >= 100
  return (
    <div
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuenow={label ? Math.round(value) : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-hidden={label ? undefined : true}
      className="absolute inset-x-0 bottom-0 h-[3px] bg-black/45"
    >
      <div
        className={cn('h-full', done ? 'bg-success' : 'bg-info')}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}

/**
 * Where the art behind a page stays (the mask's alpha): full on the right, faint on the left
 * where the title and text sit, and gone into the ground well before the body text below.
 */
const ART_MASK = (fade: string) => {
  const image = [
    `linear-gradient(to bottom, black 0%, black ${fade}, transparent 100%)`,
    'linear-gradient(to right, rgb(0 0 0 / 0.12), rgb(0 0 0 / 0.2) 50%, rgb(0 0 0 / 0.6) 82%, black)',
  ].join(', ')
  return {
    maskImage: image,
    maskComposite: 'intersect',
    WebkitMaskImage: image,
    WebkitMaskComposite: 'source-in',
  } satisfies CSSProperties
}

/**
 * A series' art behind the top of a page: its AniList banner, or, without one, its cover blown
 * up and blurred into a wash of its colours. It fades into the page's ground before the text
 * that follows, so nothing longer than a title is ever set on the picture.
 */
export function ArtBackdrop({
  banner,
  cover,
  fade = '30%',
  className,
}: {
  banner?: string | null
  cover?: string | null
  /** How far down the art holds before it starts to fade. */
  fade?: string
  className?: string
}) {
  const [loaded, setLoaded] = useState(false)
  const src = banner || cover
  if (!src) return null
  const wash = !banner
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-x-0 top-0 overflow-hidden',
        className,
      )}
      style={ART_MASK(fade)}
    >
      <img
        key={src}
        src={src}
        alt=""
        onLoad={() => setLoaded(true)}
        className={cn(
          'size-full object-cover transition-opacity duration-700 ease-(--ease)',
          wash && 'scale-125 blur-3xl saturate-150',
          // At night, a bright picture at the top of a dark screen is dimmed.
          loaded ? 'opacity-100 dark:opacity-75' : 'opacity-0',
        )}
      />
    </div>
  )
}

/**
 * Where the reader is in one book, the same everywhere a bar shows it (the library's hero, a
 * series page, a book's row): a mono line saying where, the percent at its end, and the bar in
 * the info ink, the blue of the covers' progress line. The track is the field edge, faded, so
 * its unread part shows on paper and in the dark.
 */
export function ReadingBar({
  value,
  label,
  className,
}: {
  /** 0–100. */
  value: number
  /** "Volume 2 · page 58 of 233". */
  label: ReactNode
  className?: string
}) {
  return (
    <Progress
      value={Math.round(value)}
      label={label}
      showValue
      tone="info"
      className={cn(
        '[&_[data-slot=progress-label]]:text-foreground-soft [&_[data-slot=progress-track]]:border-0 [&_[data-slot=progress-track]]:bg-field-edge/45 [&_[data-slot=progress-track]]:shadow-none [&_[data-slot=progress-value]]:text-foreground-soft',
        className,
      )}
    />
  )
}
