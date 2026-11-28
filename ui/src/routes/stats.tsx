import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo, type ReactNode } from 'react'
import {
  Button,
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
  Meter,
  Skeleton,
} from '@zonsh/ui'
import {
  ChartContainer,
  ChartHatch,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@zonsh/ui/chart'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartPieIcon } from 'licht-icons/react'
import {
  fetchReadingStats,
  type DailyActivity,
  type ReadingStats,
} from '@/lib/api'
import { countLabel } from '@/lib/utils'
import { Page } from '@/components/page'
import { PageHeader } from '@/components/page-header'
import { ErrorNotice } from '@/components/route-error'

export const Route = createFileRoute('/stats')({
  component: StatsPage,
})

const DAYS = 30

/**
 * Colour follows meaning, as on the covers: pages read are the neutral ink, and finished is the
 * success green of a finished book's progress line, wherever it shows on this page.
 */
const TONE = {
  pages: 'var(--chart-2)',
  finished: 'var(--success)',
}

// A day's pages go to one series or the other, so each day is one bar. The other is null,
// which the tooltip leaves out. The hatch tells them apart without the colour.
const chartConfig = {
  read: { label: 'Pages', color: TONE.pages },
  finishing: {
    label: 'Pages, on a day a book was finished',
    color: TONE.finished,
    pattern: 'hatch',
  },
} satisfies ChartConfig

const dayLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

/** An axis that ends on a round number, with three or four steps of 1, 2, 2.5 or 5 × 10ⁿ. */
function niceScale(max: number) {
  if (max <= 0) return { top: 10, ticks: [0, 5, 10] }
  const raw = max / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!
  const top = Math.ceil(max / step) * step
  return {
    top,
    ticks: Array.from(
      { length: Math.round(top / step) + 1 },
      (_, i) => i * step,
    ),
  }
}

/**
 * The last 30 days, one entry per day. The server only lists days with reading on them (in
 * UTC); the days between are zero, so the axis never skips one.
 */
function lastDays(activity: DailyActivity[]) {
  const byDate = new Map(activity.map((d) => [d.date, d]))
  const now = new Date()
  return Array.from({ length: DAYS }, (_, i) => {
    const day = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - (DAYS - 1 - i),
      ),
    )
    const date = day.toISOString().slice(0, 10)
    const found = byDate.get(date)
    const pages = found?.pages_read ?? 0
    const finished = found?.books_completed ?? 0
    return {
      date,
      label: dayLabel.format(day),
      pages,
      finished,
      // The chart's two series.
      read: finished ? null : pages,
      finishing: finished ? pages : null,
    }
  })
}

function StatsPage() {
  const {
    data: stats,
    error,
    isPending,
    refetch,
  } = useQuery({
    queryKey: ['readingStats'],
    queryFn: fetchReadingStats,
  })

  return (
    <Page className="flex flex-col gap-12">
      <PageHeader
        eyebrow="Reading"
        title="Statistics"
        facts="From your reading on this server"
      />
      {isPending ? (
        <StatsSkeleton />
      ) : error || !stats ? (
        <ErrorNotice
          title="Your statistics didn't load"
          error={error}
          onRetry={() => refetch()}
        />
      ) : stats.total_pages_read === 0 && stats.daily_activity.length === 0 ? (
        <Empty>
          <EmptyMedia>
            <ChartPieIcon />
          </EmptyMedia>
          <EmptyTitle render={<h2 />}>Nothing read yet</EmptyTitle>
          <EmptyDescription>
            Open a book and your pages, streaks and genres start adding up here.
          </EmptyDescription>
          <EmptyActions>
            <Button
              variant="secondary"
              nativeButton={false}
              render={<Link to="/" />}
            >
              Go to the library
            </Button>
          </EmptyActions>
        </Empty>
      ) : (
        <Stats stats={stats} />
      )}
    </Page>
  )
}

interface Figure {
  label: string
  value: string
  /** A few words after the value, in the same line: "of those started". */
  unit?: string
  /** Counts something finished: a green dot by its label, as in the chart. */
  finished?: boolean
}

/** A section's title, with its context beside it, or under it on a phone. */
function StatsSection({
  id,
  title,
  context,
  children,
}: {
  id: string
  title: string
  context: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:gap-3">
        <h2
          id={id}
          className="m-0 font-heading text-[22px] leading-tight font-light tracking-[-0.01em]"
        >
          {title}
        </h2>
        <p className="m-0 font-mono text-xs text-muted-foreground tabular-nums">
          {context}
        </p>
      </div>
      {children}
    </section>
  )
}

function Stats({ stats }: { stats: ReadingStats }) {
  const days = useMemo(
    () => lastDays(stats.daily_activity),
    [stats.daily_activity],
  )
  const pagesThisMonth = days.reduce((sum, d) => sum + d.pages, 0)
  const scale = niceScale(Math.max(...days.map((d) => d.pages)))
  const activeDays = days.filter((d) => d.pages > 0).length
  const hasRead = days.some((d) => d.read)
  const hasFinishing = days.some((d) => d.finishing)
  const inProgress = stats.volumes_in_progress + stats.chapters_in_progress

  // Every figure the same shape (a label, a value), so a row of them has no holes; six, so
  // the row shares its column edges with the two lead figures and the genres.
  const figures: Figure[] = [
    {
      label: 'Finished',
      value: `${Math.round(stats.completion_rate * 100)}%`,
      unit: 'of those started',
      finished: true,
    },
    ...(stats.volumes_completed > 0
      ? [
          {
            label: 'Volumes read',
            value: stats.volumes_completed.toLocaleString('en-US'),
            finished: true,
          },
        ]
      : []),
    ...(stats.chapters_completed > 0
      ? [
          {
            label: 'Chapters read',
            value: stats.chapters_completed.toLocaleString('en-US'),
            finished: true,
          },
        ]
      : []),
    ...(inProgress > 0
      ? [{ label: 'Reading now', value: inProgress.toLocaleString('en-US') }]
      : []),
    {
      label: 'Days read',
      value: activeDays.toLocaleString('en-US'),
      unit: `of the last ${DAYS}`,
    },
    {
      label: 'Series started',
      value: stats.total_series_touched.toLocaleString('en-US'),
    },
  ]

  const best = stats.top_genres[0]?.count ?? 1

  return (
    <>
      {/* The two figures that lead: how much, and how lately. */}
      <dl className="m-0 grid grid-cols-2 gap-x-6 border-t border-border/60 pt-6">
        <div className="flex min-w-0 flex-col gap-3">
          <dt className="eyebrow">Pages read</dt>
          <dd className="m-0 flex flex-col gap-2">
            <span className="font-heading text-[44px] leading-none font-light tracking-[-0.02em] tabular-nums sm:text-[64px]">
              {stats.total_pages_read.toLocaleString('en-US')}
            </span>
            <span className="text-sm text-muted-foreground">
              {pagesThisMonth.toLocaleString('en-US')} in the last {DAYS} days
            </span>
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <dt className="eyebrow">Current streak</dt>
          <dd className="m-0 flex flex-col gap-2">
            <span className="flex items-baseline gap-2">
              <span className="font-heading text-[44px] leading-none font-light tracking-[-0.02em] tabular-nums sm:text-[64px]">
                {stats.current_streak}
              </span>
              <span className="font-heading text-xl font-light text-foreground-soft">
                {stats.current_streak === 1 ? 'day' : 'days'}
              </span>
            </span>
            <span className="text-sm text-muted-foreground">
              Longest {countLabel(stats.longest_streak, 'day')}
            </span>
          </dd>
        </div>
      </dl>

      {/* A phone: a divided list, label left and figure right. Wider: a row of tiles. */}
      <dl className="m-0 grid grid-cols-1 gap-x-6 max-sm:border-b max-sm:border-border/60 sm:grid-cols-2 lg:grid-cols-6">
        {figures.map((figure) => (
          <div
            key={figure.label}
            className="flex min-w-0 items-baseline justify-between gap-4 border-t border-border/60 py-3.5 sm:flex-col sm:items-start sm:justify-start sm:gap-2.5 sm:pt-4 sm:pb-5"
          >
            <dt className="eyebrow flex items-center gap-2 whitespace-nowrap">
              {figure.finished && (
                <span
                  aria-hidden
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: TONE.finished }}
                />
              )}
              {figure.label}
            </dt>
            <dd className="m-0 flex flex-wrap items-baseline gap-x-2 gap-y-1 max-sm:flex-row-reverse">
              <span className="font-mono text-xl leading-none text-foreground tabular-nums sm:text-2xl">
                {figure.value}
              </span>
              {figure.unit && (
                <span className="font-mono text-xs text-muted-foreground">
                  {figure.unit}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <StatsSection
        id="activity-title"
        title="Pages per day"
        context={`Last ${DAYS} days · ${countLabel(pagesThisMonth, 'page')} on ${countLabel(activeDays, 'day')}`}
      >
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-72"
          aria-label={`Pages read per day over the last ${DAYS} days`}
        >
          <BarChart
            data={days}
            margin={{ top: 8, right: 20, left: 0, bottom: 0 }}
          >
            <ChartHatch id="hatch-finishing" color="var(--color-finishing)" />
            <CartesianGrid />
            <XAxis dataKey="label" tickMargin={8} minTickGap={24} />
            <YAxis
              width={40}
              tickMargin={4}
              domain={[0, scale.top]}
              ticks={scale.ticks}
              tickFormatter={(v: number) =>
                v >= 1000 ? `${Math.round(v / 100) / 10}K` : String(v)
              }
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  valueFormatter={(value) =>
                    Number(value).toLocaleString('en-US')
                  }
                />
              }
            />
            {/* Only the series with days in them, so the legend never lists one the
                chart doesn't show. */}
            {hasRead && (
              <Bar
                dataKey="read"
                stackId="day"
                fill="var(--color-read)"
                radius={[3, 3, 0, 0]}
                maxBarSize={24}
              />
            )}
            {hasFinishing && (
              <Bar
                dataKey="finishing"
                stackId="day"
                fill="url(#hatch-finishing)"
                radius={[3, 3, 0, 0]}
                maxBarSize={24}
              />
            )}
            {hasFinishing && <ChartLegend content={<ChartLegendContent />} />}
          </BarChart>
        </ChartContainer>
        {/* The values as a table, for screen readers. A table ignores overflow, so the
            visually hidden box is a div around it. */}
        <div className="sr-only">
          <table>
            <caption>
              Pages per day, counted from where you left each book on the day
              you last read it.
            </caption>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Pages</th>
                <th scope="col">Books finished</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date}>
                  <th scope="row">{d.label}</th>
                  <td>{d.pages}</td>
                  <td>{d.finished}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </StatsSection>

      {stats.top_genres.length > 0 && (
        <StatsSection
          id="genres-title"
          title="Top genres"
          context="Books finished, by genre"
        >
          <ol className="m-0 grid list-none gap-x-6 gap-y-4 border-t border-border/60 p-0 pt-5 sm:grid-cols-2">
            {stats.top_genres.map((g) => (
              <li key={g.genre}>
                <Meter
                  // Books finished, so finished's green.
                  tone="success"
                  label={g.genre}
                  value={g.count}
                  max={best}
                  showValue
                  format={{ style: 'decimal' }}
                  getAriaValueText={(_, value) => countLabel(value, 'book')}
                />
              </li>
            ))}
          </ol>
        </StatsSection>
      )}
    </>
  )
}

function StatsSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-12">
      <span className="sr-only">Loading your statistics…</span>
      <div className="grid grid-cols-2 gap-x-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-3 border-t border-border/60 pt-4 pb-6"
          >
            <Skeleton shape="text" className="w-24" />
            <Skeleton shape="text" className="h-6 w-20" />
          </div>
        ))}
      </div>
      <Skeleton className="h-72 rounded-none" />
    </div>
  )
}
