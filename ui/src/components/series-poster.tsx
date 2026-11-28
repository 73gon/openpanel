import { memo, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Skeleton } from '@zonsh/ui'
import { CheckIcon } from 'licht-icons/react'
import { getSeriesThumbnailUrl, type Series } from '@/lib/api'
import { displaySeriesName } from '@/lib/anilist'
import { useSeriesProgress } from '@/lib/progress'
import { countLabel, cn } from '@/lib/utils'
import { Cover, CoverProgress } from '@/components/cover'

/** The gap between posters (px). */
export const POSTER_GAP = 16

/**
 * The narrowest a poster gets in a grid (px): about 100 on a phone (three across), 150 on a
 * laptop (six across beside the sidebar), growing to 220 on a wide screen, so a big screen shows
 * bigger covers as well as more of them. The same sum as `--poster` in styles.css.
 */
export function posterMin(viewport: number): number {
  return Math.min(220, Math.max(100, 72 + viewport * 0.055))
}

/**
 * The columns every poster grid uses: as many `--poster`-wide posters as the column holds (it
 * sits beside a sidebar that collapses, so the container, not the viewport, decides), never
 * fewer than two.
 */
export const POSTER_GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(min(var(--poster),calc(50%_-_0.5rem)),1fr))] gap-x-4 gap-y-7 sm:gap-y-8'

/** How many columns POSTER_GRID makes in a column this wide. */
export function posterColumns(width: number, viewport: number): number {
  return Math.max(
    2,
    Math.floor((width + POSTER_GAP) / (posterMin(viewport) + POSTER_GAP)),
  )
}

/**
 * A poster's width on a shelf: on a phone, wide enough that two and most of a third show; from
 * `sm`, a column of the grid below (`--tile`, which Shelf measures), so a shelf's covers line up
 * with the library's and the last whole one ends on the content's edge.
 */
export const SHELF_TILE = 'w-30 shrink-0 snap-start sm:w-(--tile,var(--poster))'

/**
 * The words under a cover: the title on up to two lines and a mono line of facts right under
 * it, in a block always as tall as two lines of title and the facts, so a row of posters takes
 * the same height whatever its titles.
 */
export function PosterCaption({
  title,
  meta,
  dim,
}: {
  title: ReactNode
  meta?: ReactNode
  /** Quieter title (a book already read). */
  dim?: boolean
}) {
  return (
    <div className="mt-2.5 min-h-[calc(2lh+1.375rem)] text-[13px] leading-snug sm:mt-3 sm:text-[15px]">
      <p
        className={cn(
          'm-0 line-clamp-2 text-pretty',
          dim ? 'text-foreground-soft' : 'text-foreground',
        )}
      >
        {title}
      </p>
      {meta != null && (
        <p className="m-0 mt-1 font-mono text-[11px] leading-[1.5] text-pretty text-muted-foreground tabular-nums sm:text-[12px]">
          {meta}
        </p>
      )}
    </div>
  )
}

/** "Novel" at the foot of a cover: a flat label in the page's paper, above the progress line. */
export function NovelLabel({ raised }: { raised?: boolean }) {
  return (
    <span
      className={cn(
        'absolute left-0 rounded-tr-[calc(var(--radius-button)/2)] bg-background/90 px-1.5 py-px text-[11px] leading-4 text-foreground-soft',
        raised ? 'bottom-[3px]' : 'bottom-0',
      )}
    >
      Novel
    </span>
  )
}

/**
 * The poster's line under the title: how much of it there is, and when it began. The year is
 * the part to give up on a phone's three columns; a number is never cut short.
 */
export function seriesMeta(series: Series): ReactNode {
  const unit = series.book_type === 'volume' ? 'volume' : 'chapter'
  if (series.group) {
    return `${countLabel(series.group.parts, 'part')} · ${countLabel(series.book_count, unit)}`
  }
  return (
    <>
      {countLabel(series.book_count, unit)}
      {series.year && <span className="max-sm:hidden"> · {series.year}</span>}
    </>
  )
}

export const SeriesPoster = memo(function SeriesPoster({
  series,
  className,
}: {
  series: Series
  className?: string
}) {
  const group = series.group
  const name = group
    ? displaySeriesName(group.name)
    : displaySeriesName(series.name, series.anilist_id)
  const { data: progress } = useSeriesProgress()
  // A story group's progress is all its parts'
  const mine = (group?.members ?? [series.id]).reduce(
    (sum, id) => ({
      read: sum.read + (progress?.[id]?.read ?? 0),
      reading: sum.reading + (progress?.[id]?.reading ?? 0),
    }),
    { read: 0, reading: 0 },
  )
  const total = series.book_count
  const read = Math.min(mine.read, total)
  const finished = total > 0 && read >= total
  const started = !finished && (read > 0 || mine.reading > 0)
  const unit = series.book_type === 'volume' ? 'volume' : 'chapter'
  // A book under way counts for a sliver, so a first open shows on the bar.
  const pct = total > 0 ? Math.max(4, Math.round((read / total) * 100)) : 0

  return (
    <Link
      {...(group
        ? { to: '/groups/$groupId', params: { groupId: group.id } }
        : { to: '/series/$seriesId', params: { seriesId: series.id } })}
      className={cn('group/poster block focus-ring', className)}
    >
      <Cover
        src={
          series.anilist_cover_url ??
          getSeriesThumbnailUrl(series.id, series.cover_version)
        }
        fallback={name}
        imgClassName="group-hover/poster:scale-[1.03]"
      >
        {(started || finished) && (
          <CoverProgress value={finished ? 100 : pct} />
        )}
        {/* Light novels are read as text: say so, since their covers look like manga. */}
        {series.kind === 'novel' && <NovelLabel raised={started || finished} />}
        {finished && (
          <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-background/85 text-success sm:top-2 sm:right-2 sm:size-6">
            <CheckIcon className="size-3 sm:size-3.5" aria-hidden />
          </span>
        )}
      </Cover>
      <PosterCaption
        title={name}
        meta={
          finished
            ? `${countLabel(total, unit)} · read`
            : started
              ? // "0 of" would say not started: a first book under way reads as reading.
                read > 0
                ? `${read} of ${countLabel(total, unit)}`
                : `${countLabel(total, unit)} · reading`
              : seriesMeta(series)
        }
      />
    </Link>
  )
})

export function PosterSkeleton({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden>
      <Skeleton
        shape="item"
        className="aspect-[5/7] w-full rounded-[calc(var(--radius-button)/2)]"
      />
      <Skeleton shape="text" className="mt-3 w-4/5" />
      <Skeleton shape="text" className="mt-[calc(1lh+0.25rem)] w-1/2" />
    </div>
  )
}
