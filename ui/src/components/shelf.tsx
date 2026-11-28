import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Button, Heading } from '@zonsh/ui'
import { ChevronLeftIcon, ChevronRightIcon } from 'licht-icons/react'
import { useDragScroll } from '@/lib/use-drag-scroll'
import { pad2 } from '@/lib/utils'
import { POSTER_GAP, posterColumns } from '@/components/series-poster'

/**
 * The scroller runs out under the page's gutter on both sides, and the art fades out across it:
 * a cover sliding past the content's edge dims away instead of being cut by the window.
 */
const EDGE_FADE =
  'linear-gradient(to right, transparent, black var(--shelf-gutter), black calc(100% - var(--shelf-gutter)), transparent)'

/**
 * A titled row that scrolls sideways: a Licht group title with a mono count, and round
 * secondary arrows on wider screens. From `sm` its covers are the library grid's columns, so a
 * shelf's last whole cover ends on the content's edge, and what lies beyond fades out in the
 * gutter. A mouse can drag it, as a finger swipes it.
 */
export function Shelf({
  title,
  count,
  action,
  children,
}: {
  title: string
  count?: number
  /** A quiet link beside the arrows ("See all"). */
  action?: ReactNode
  children: ReactNode
}) {
  const section = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useDragScroll(scroller)
  const [tile, setTile] = useState<number>()
  const [edges, setEdges] = useState({ start: true, end: false })

  const update = useCallback(() => {
    const el = scroller.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft >= max - 1 })
  }, [])

  // The column width of a grid as wide as the content (the section, inside the gutters).
  useLayoutEffect(() => {
    const el = section.current
    if (!el) return
    const measure = () => {
      const width = el.clientWidth
      const cols = posterColumns(width, window.innerWidth)
      setTile((width - (cols - 1) * POSTER_GAP) / cols)
      update()
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [update])

  const scroll = (dir: 1 | -1) => {
    const el = scroller.current
    if (!el) return
    // A page of whole covers: the content's width, the gutters left out.
    const page =
      el.clientWidth - 2 * parseFloat(getComputedStyle(el).paddingLeft)
    el.scrollBy({ left: dir * (page + POSTER_GAP), behavior: 'smooth' })
  }

  return (
    <section ref={section} aria-label={title}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <Heading level={4} as="h2" className="truncate">
            {title}
          </Heading>
          {count != null && (
            <span className="font-mono text-[12px] text-muted-foreground tabular-nums">
              {pad2(count)}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {!(edges.start && edges.end) && (
            <div className="hidden gap-2 sm:flex">
              <Button
                variant="secondary"
                size="icon-sm"
                aria-label={`Scroll ${title} back`}
                disabled={edges.start}
                onClick={() => scroll(-1)}
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                variant="secondary"
                size="icon-sm"
                aria-label={`Scroll ${title} on`}
                disabled={edges.end}
                onClick={() => scroll(1)}
              >
                <ChevronRightIcon />
              </Button>
            </div>
          )}
        </div>
      </div>
      <div
        ref={scroller}
        onScroll={update}
        style={
          {
            '--tile': tile ? `${tile}px` : undefined,
            maskImage: EDGE_FADE,
            WebkitMaskImage: EDGE_FADE,
          } as CSSProperties
        }
        className="scrollbar-hide -mx-(--shelf-gutter) flex snap-x gap-4 overflow-x-auto scroll-px-(--shelf-gutter) px-(--shelf-gutter) pb-2 [--shelf-gutter:--spacing(6)] pointer-fine:cursor-grab data-dragging:cursor-grabbing data-dragging:snap-none sm:[--shelf-gutter:--spacing(10)] lg:[--shelf-gutter:--spacing(16)]"
      >
        {children}
      </div>
    </section>
  )
}
