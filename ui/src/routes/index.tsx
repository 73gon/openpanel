import { createFileRoute } from '@tanstack/react-router'
import { RouteErrorComponent } from '@/components/route-error'
import { fetchAllSeries, type SeriesKind } from '@/lib/api'
import { libraryGroupingQuery } from '@/lib/library-grouping'
import { queryClient } from '@/lib/query'
import { HomePage, HomeSkeleton, SERIES_PER_PAGE } from '@/components/home-page'

export type LibrarySort = 'name' | 'year' | 'score' | 'recently_added'

export interface LibrarySearch {
  sort?: LibrarySort
  dir?: 'asc' | 'desc'
  genre?: string
  status?: string
  kind?: SeriesKind
}

const SORTS: LibrarySort[] = ['name', 'year', 'score', 'recently_added']

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): LibrarySearch => ({
    ...(SORTS.includes(search.sort as LibrarySort)
      ? { sort: search.sort as LibrarySort }
      : {}),
    ...(search.dir === 'asc' || search.dir === 'desc'
      ? { dir: search.dir }
      : {}),
    ...(typeof search.genre === 'string' && search.genre
      ? { genre: search.genre }
      : {}),
    ...(typeof search.status === 'string' && search.status
      ? { status: search.status }
      : {}),
    ...(search.kind === 'comic' || search.kind === 'novel'
      ? { kind: search.kind }
      : {}),
  }),
  loader: async () => {
    try {
      // The unfiltered first page, for a fast first paint; filters load in the page. Story
      // groups as the reader likes them, one poster each or every part.
      const grouping = await queryClient
        .ensureQueryData(libraryGroupingQuery)
        .catch(() => 'groups' as const)
      const data = await fetchAllSeries({
        page: 1,
        perPage: SERIES_PER_PAGE,
        grouped: grouping === 'groups',
      })
      return {
        series: data.series,
        total: data.total,
        grouping,
        offline: false,
      }
    } catch {
      // Offline or server unreachable — flag it so HomePage shows downloads
      return {
        series: [],
        total: 0,
        grouping: 'groups' as const,
        offline: true,
      }
    }
  },
  pendingComponent: HomeSkeleton,
  errorComponent: RouteErrorComponent,
  component: HomePage,
})
