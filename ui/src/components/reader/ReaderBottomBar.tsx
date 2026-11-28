import { Link } from '@tanstack/react-router'
import { Button, DirectionProvider, Slider } from '@zonsh/ui'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from 'licht-icons/react'
import type { ReactNode } from 'react'
import type { Book, BookDetail } from '@/lib/api'
import type { ReadDirection } from '@/lib/reader-store'
import { stripTitleZeros } from '@/lib/utils'
import { shortBookLabel } from './ReaderChrome'

interface ReaderBottomBarProps {
  book: BookDetail
  currentPage: number
  direction: ReadDirection
  prevBook: Book | null
  nextBook: Book | null
  goToPage: (page: number) => void
  goForward: () => void
  goBackward: () => void
  /** Where in the book, in words: "Chapter 3 · 135 of 279". Defaults to the page. */
  place?: string
  /** A control before the slider: the contents, say. */
  leading?: ReactNode
}

/** The height of the bottom bar, in px, above the safe area: a phone's is two rows. */
export const BOTTOM_BAR_HEIGHT = { phone: 76, wide: 56 }

/**
 * The bar along the bottom: where you are, a slider through the book, and the neighbouring books
 * at its ends, named. Everything follows the reading direction: right to left, the next page and
 * the next book are on the left. On a phone the place sits on a line of its own above the
 * controls, and the page arrows give way to the slider (the page's sides turn it).
 */
export function ReaderBottomBar({
  book,
  currentPage,
  direction,
  prevBook,
  nextBook,
  goToPage,
  goForward,
  goBackward,
  place,
  leading,
}: ReaderBottomBarProps) {
  const rtl = direction === 'rtl'
  const leftBook = rtl ? nextBook : prevBook
  const rightBook = rtl ? prevBook : nextBook
  const atStart = currentPage <= 1
  const atEnd = currentPage >= book.page_count
  const where = place ?? `Page ${currentPage} of ${book.page_count}`

  return (
    <div className="border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] text-foreground">
      <p
        className="m-0 truncate px-4 pt-2 text-center font-mono text-[11px] text-muted-foreground tabular-nums md:hidden"
        aria-hidden
      >
        {where}
      </p>
      <div
        role="group"
        aria-label="Pages"
        className="mx-auto flex h-13 w-full max-w-4xl items-center gap-1 px-[max(0.25rem,env(safe-area-inset-left,0px))] max-md:[--icon-button:2.75rem] md:h-14 md:gap-2 md:px-4"
      >
        {leading}
        <BookLink
          book={leftBook}
          side="left"
          label={rtl ? 'Next' : 'Previous'}
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label={rtl ? 'Next page' : 'Previous page'}
          onClick={rtl ? goForward : goBackward}
          disabled={rtl ? atEnd : atStart}
          className="max-md:hidden"
        >
          <ChevronLeftIcon />
        </Button>
        <DirectionProvider direction={direction}>
          {/* Drawn in the text's own colour on every ground: a light thumb and fill on a dark
              page, a dark one on paper, ringed in the ground so it stands off the fill */}
          <div
            dir={direction}
            className="min-w-0 flex-1 px-2 [&_[data-slot=slider-indicator]]:bg-(--reader-ink)! [&_[data-slot=slider-thumb]]:bg-(--reader-ink)! [&_[data-slot=slider-thumb]]:shadow-[0_0_0_3px_var(--background),0_1px_3px_3px_rgb(0_0_0/0.25)]! [&_[data-slot=slider-track]]:bg-[color-mix(in_oklab,var(--reader-ink)_22%,transparent)]! [&_[data-slot=slider-track]]:shadow-none!"
          >
            <Slider
              min={1}
              max={book.page_count}
              value={currentPage}
              onValueChange={(value) => goToPage(value)}
              thumbLabels={['Page']}
              className="w-full"
            />
          </div>
        </DirectionProvider>
        <Button
          variant="ghost"
          size="icon"
          aria-label={rtl ? 'Previous page' : 'Next page'}
          onClick={rtl ? goBackward : goForward}
          disabled={rtl ? atStart : atEnd}
          className="max-md:hidden"
        >
          <ChevronRightIcon />
        </Button>
        <span className="shrink-0 px-1 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums max-md:hidden">
          {currentPage}
          <span className="opacity-70"> of {book.page_count}</span>
        </span>
        <BookLink
          book={rightBook}
          side="right"
          label={rtl ? 'Previous' : 'Next'}
        />
      </div>
    </div>
  )
}

/** A neighbouring book, by its short name: "Vol. 2 →". */
function BookLink({
  book,
  side,
  label,
}: {
  book: Book | null
  side: 'left' | 'right'
  label: 'Previous' | 'Next'
}) {
  if (!book) return null
  const title = stripTitleZeros(book.title)
  return (
    <Button
      variant="ghost"
      size="sm"
      nativeButton={false}
      render={<Link to="/read/$bookId" params={{ bookId: book.id }} replace />}
      aria-label={`${label}: ${title}`}
      title={title}
      className="shrink-0 px-2"
    >
      {side === 'left' && <ArrowLeftIcon />}
      <span className="max-w-28 truncate">{shortBookLabel(book.title)}</span>
      {side === 'right' && <ArrowRightIcon />}
    </Button>
  )
}
