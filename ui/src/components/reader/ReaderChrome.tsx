import { Link } from '@tanstack/react-router'
import { Button, ThemeScope } from '@zonsh/ui'
import { ArrowLeftIcon } from 'licht-icons/react'
import { useEffect, type ComponentProps, type ReactNode } from 'react'
import { displaySeriesName } from '@/lib/anilist'
import type { Ground } from '@/lib/reader-look'
import { useSeriesExit } from '@/lib/history-trail'
import { useAccent } from '@/theme/use-accent'
import { cn, stripTitleZeros } from '@/lib/utils'

/**
 * A reader's ground: the page colour the book is read on and the scheme of the controls over it,
 * whatever the app's own light or dark. Menus and sheets opened inside take the same scheme. The
 * phone's browser bar takes the ground too, while the book is open.
 */
export function ReaderGround({
  ground,
  className,
  style,
  children,
  ...props
}: ComponentProps<'div'> & { ground: Ground }) {
  const { accent } = useAccent()
  useThemeColor(ground.background)
  return (
    // The app's colour reaches a scope through an ancestor that names it
    <div data-accent={accent} className="contents">
      <ThemeScope
        scheme={ground.scheme}
        className={className}
        style={
          {
            ...style,
            '--background': ground.background,
            // The bars' titles in the text's own colour, never brighter than the page
            '--reader-ink': ground.color,
            background: ground.background,
          } as React.CSSProperties
        }
        {...props}
      >
        {children}
      </ThemeScope>
    </div>
  )
}

function useThemeColor(color: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]:not([media])',
    )
    const ctx = document.createElement('canvas').getContext('2d')
    if (!meta || !ctx) return
    const before = meta.content
    ctx.fillStyle = color
    meta.content = ctx.fillStyle
    return () => {
      meta.content = before
    }
  }, [color])
}

/**
 * The controls step back while reading and come back on a tap. Over the page's margins, never
 * the text: each reader keeps its text clear of the bars' height.
 */
export function ChromeReveal({
  shown,
  edge,
  className,
  children,
  ...props
}: ComponentProps<'div'> & { shown: boolean; edge: 'top' | 'bottom' }) {
  return (
    <div
      className={cn(
        'absolute inset-x-0 z-20 transition-[opacity,translate] duration-(--duration-reveal) ease-(--ease)',
        edge === 'top' ? 'top-0' : 'bottom-0',
        shown
          ? 'translate-y-0 opacity-100'
          : cn(
              'pointer-events-none opacity-0',
              edge === 'top' ? '-translate-y-2' : 'translate-y-2',
            ),
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

/** The height of the top bar's row, in px; the readers keep their text below it. */
export const BAR_HEIGHT = 52

/**
 * The top bar: back to the series, the book, and the reader's tools. One bar across the
 * screen, on the page's own ground, so the title has the room it needs.
 */
export function ReaderHeader({
  book,
  detail,
  actions,
}: {
  book: { title: string; series_id: string; series_name: string }
  /** Where in the book, after its title: the chapter. */
  detail?: string | null
  actions: ReactNode
}) {
  const exit = useSeriesExit(book.series_id)
  const series = displaySeriesName(book.series_name)
  return (
    <header className="border-b border-border bg-background pt-[env(safe-area-inset-top,0px)] text-foreground">
      <div
        // On a phone each control gets a 44px slot, a finger's width apart
        className="flex items-center gap-1 pr-[max(0.25rem,env(safe-area-inset-right,0px))] pl-[max(0.25rem,env(safe-area-inset-left,0px))] max-sm:[--icon-button:2.75rem] sm:gap-2 sm:px-3"
        style={{ height: BAR_HEIGHT }}
      >
        <Button
          variant="ghost"
          size="icon"
          nativeButton={false}
          render={
            <Link
              to="/series/$seriesId"
              params={{ seriesId: book.series_id }}
              replace
              onClick={exit.onClick}
            />
          }
          aria-label={`Back to ${series}`}
          className="shrink-0"
        >
          <ArrowLeftIcon />
        </Button>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="m-0 truncate text-sm font-medium text-(--reader-ink)">
            {series}
          </p>
          <p className="m-0 truncate font-mono text-[11px] text-muted-foreground">
            {stripTitleZeros(book.title)}
            {detail && <span className="max-sm:hidden"> · {detail}</span>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">{actions}</div>
      </div>
    </header>
  )
}

/** "Volume 2" as "Vol. 2", "Chapter 139" as "Ch. 139": a neighbouring book named in little room. */
export function shortBookLabel(title: string): string {
  const own = stripTitleZeros(title).split(' · ').pop() ?? title
  return own.replace(/^Volume\s+/i, 'Vol. ').replace(/^Chapter\s+/i, 'Ch. ')
}
