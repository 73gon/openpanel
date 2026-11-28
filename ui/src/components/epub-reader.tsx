import { Link, useNavigate } from '@tanstack/react-router'
import {
  Button,
  Card,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  Eyebrow,
  Heading,
  Spinner,
  useTheme,
} from '@zonsh/ui'
import { ArrowLeftIcon, ArrowRightIcon } from 'licht-icons/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BAR_HEIGHT,
  BOTTOM_BAR_HEIGHT,
  BookmarksAction,
  BookmarksPanel,
  ChromeReveal,
  ContentsAction,
  FullscreenAction,
  ReaderBottomBar,
  ReaderGround,
  ReaderHeader,
  TextSettings,
} from '@/components/reader'
import {
  createBookmark,
  deleteBookmark,
  fetchBookDetail,
  fetchBookFile,
  fetchBookmarks,
  fetchBooks,
  fetchProgress,
  updateProgress,
  type Book,
  type BookDetail,
  type Bookmark,
  type PartBook,
} from '@/lib/api'
import { partName } from '@/lib/anilist'
import { getDownloadMeta, getDownloadedFile } from '@/lib/downloads'
import {
  CHARS_PER_PAGE,
  openEpub,
  zipSource,
  type BookSource,
  type Epub,
  type EpubTocEntry,
} from '@/lib/epub'
import { remoteSource } from '@/lib/epub-remote'
import {
  formatLocator,
  overallFraction,
  pageAt,
  pageStart,
  parseLocator,
  positionAt,
  type EpubPosition,
} from '@/lib/epub-position'
import { BookView, type TextLayout } from '@/lib/epub-view'
import { queryClient, queryKeys } from '@/lib/query'
import { BOOK_FONT_FACES, BOOK_SANS, BOOK_SERIF } from '@/lib/reader-fonts'
import { GROUNDS, useReaderLook, type GroundId } from '@/lib/reader-look'
import { useReaderPrefs, type TextPrefs } from '@/lib/reader-store'
import { useAppStore } from '@/lib/store'
import { useIsPhone } from '@/lib/use-media-query'
import { useWakeLock } from '@/lib/use-wake-lock'
import { useSeriesExit } from '@/lib/history-trail'
import { cn, stripTitleZeros } from '@/lib/utils'

/** Licht, the book face; Licht Sans the other choice; or the book's own fonts. */
const FONTS: Record<TextPrefs['font'], string | null> = {
  book: null,
  serif: BOOK_SERIF,
  sans: BOOK_SANS,
}
const LINE_HEIGHTS: Record<TextPrefs['lineHeight'], number> = {
  tight: 1.4,
  normal: 1.6,
  loose: 1.85,
}
const MARGINS: Record<TextPrefs['margins'], number> = {
  narrow: 16,
  normal: 32,
  wide: 64,
}
/**
 * The text's own room above and below, in px, clear of the bars (which cover only the margins).
 * The frame itself sits inside the screen's safe areas.
 */
const ROOM = {
  phone: { top: BAR_HEIGHT + 28, bottom: BOTTOM_BAR_HEIGHT.phone + 20 },
  wide: { top: BAR_HEIGHT + 28, bottom: BOTTOM_BAR_HEIGHT.wide + 24 },
}

/** A book of another part of the story, as the bars show a book: titled with its part. */
function partBookAsBook(part: PartBook | null, story: string): Book | null {
  if (!part) return null
  const name = partName(part.series_name, part.series_anilist_id, story)
  return {
    id: part.id,
    title: `${name} · ${stripTitleZeros(part.title)}`,
    page_count: 0,
    sort_order: 0,
  }
}

/**
 * The reader for novels (EPUB). The whole file is read in the browser, one chapter at a time
 * shown in a frame, as pages turned sideways or one long scroll, in the reader's type. A place
 * is a chapter and how far through it, saved with the page it counts as.
 */
export function EpubReader({
  bookId,
  initialPage,
}: {
  bookId: string
  initialPage?: number
}) {
  const navigate = useNavigate()
  const setReaderActive = useAppStore((s) => s.setReaderActive)
  const prefs = useReaderPrefs()
  const text = prefs.text
  useWakeLock(prefs.keepScreenOn)

  const [book, setBook] = useState<BookDetail | null>(null)
  const exit = useSeriesExit(book?.series_id ?? '')
  const [epub, setEpub] = useState<Epub | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pos, setPos] = useState<EpubPosition>({ chapter: 0, fraction: 0 })
  const [atBookEnd, setAtBookEnd] = useState(false)
  const [shown, setShown] = useState(false)
  const [ended, setEnded] = useState(false)

  const [siblings, setSiblings] = useState<Book[]>([])
  const [partBooks, setPartBooks] = useState<{
    story: string
    prev: PartBook | null
    next: PartBook | null
  }>({ story: '', prev: null, next: null })
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [addingBookmark, setAddingBookmark] = useState(false)

  const [showUI, setShowUI] = useState(true)
  const [showToc, setShowToc] = useState(false)
  const [showBookmarks, setShowBookmarks] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const overlayOpen = showToc || showBookmarks || settingsOpen

  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }, [])

  const frameRef = useRef<HTMLIFrameElement>(null)
  const viewRef = useRef<BookView | null>(null)
  const startRef = useRef<EpubPosition | null>(null)
  /** Where the book opened, as laid out: no need to save it back. */
  const openedAt = useRef<string | null>(null)

  // ── Loading ──

  useEffect(() => {
    setReaderActive(true)
    return () => {
      setReaderActive(false)
      setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.continueReading(),
        })
        void queryClient.invalidateQueries({
          queryKey: queryKeys.seriesProgress(),
        })
      }, 800)
    }
  }, [setReaderActive])

  useEffect(() => {
    let cancelled = false
    let opened: Epub | null = null
    async function load() {
      try {
        let detail: BookDetail
        let progress: Awaited<ReturnType<typeof fetchProgress>> = null
        try {
          ;[detail, progress] = await Promise.all([
            fetchBookDetail(bookId),
            fetchProgress(bookId),
          ])
        } catch (err) {
          // Offline: a downloaded book still opens, from the start
          const meta = await getDownloadMeta(bookId)
          if (!meta) throw err
          detail = {
            id: meta.bookId,
            title: meta.title,
            series_id: meta.seriesId,
            series_name: meta.seriesName,
            page_count: 0,
            file_size: meta.totalSize,
            format: 'epub',
            metadata: { writer: null, year: null, summary: null },
          }
        }
        // A reply that isn't the book (an answer from a proxy, say) isn't read as one
        if (!detail?.id)
          throw new Error('The server didn’t say what this book is.')
        // A downloaded copy reads from the device; otherwise the server sends the text the
        // book is laid out from, and each picture as it's reached
        const downloaded = await getDownloadedFile(bookId)
        let source: BookSource
        if (downloaded) source = zipSource(downloaded)
        else {
          try {
            source = await remoteSource(bookId)
          } catch {
            // A server from before it served a book's files one at a time
            source = zipSource(await fetchBookFile(bookId, detail.version))
          }
        }
        if (cancelled) return
        opened = await openEpub(source)
        if (cancelled) {
          opened.close()
          return
        }
        const chars = opened.chapters.map((c) => c.chars)
        const pageCount =
          detail.page_count > 0
            ? detail.page_count
            : Math.max(1, Math.ceil(opened.totalChars / CHARS_PER_PAGE))
        const pageCountOf = { ...detail, page_count: pageCount }

        // Where to open: a page asked for, the saved place, or the saved page
        const saved = parseLocator(progress?.locator, opened.chapters.length)
        startRef.current =
          initialPage !== undefined
            ? positionAt(chars, pageStart(initialPage, pageCount))
            : progress?.is_completed
              ? { chapter: 0, fraction: 0 }
              : (saved ??
                (progress && progress.page > 1
                  ? positionAt(chars, pageStart(progress.page, pageCount))
                  : { chapter: 0, fraction: 0 }))
        setBook(pageCountOf)
        setEpub(opened)

        const [booksData, marks] = await Promise.all([
          fetchBooks(detail.series_id).catch(() => null),
          fetchBookmarks(bookId).catch(() => [] as Bookmark[]),
        ])
        if (cancelled) return
        if (booksData) {
          setSiblings(booksData.books)
          setPartBooks({
            story: booksData.group?.name ?? '',
            prev: booksData.group?.prev_part_book ?? null,
            next: booksData.group?.next_part_book ?? null,
          })
        }
        setBookmarks(marks)
      } catch (err) {
        console.error('Failed to open book:', err)
        if (!cancelled) {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'The book couldn’t be opened.',
          )
        }
      }
    }
    void load()
    return () => {
      cancelled = true
      opened?.close()
    }
  }, [bookId, initialPage])

  // ── Layout ──

  const phone = useIsPhone()
  const look = useReaderLook()
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    void useReaderLook.getState().load()
  }, [])
  // The ground picked; until then the app's light or dark (or the sepia of the old "Paper")
  const groundId: GroundId =
    look.ground ??
    (text.theme === 'paper'
      ? 'sepia'
      : resolvedTheme === 'dark'
        ? 'dark'
        : 'paper')
  const ground = GROUNDS[groundId]

  const layout: TextLayout = useMemo(() => {
    const room = phone ? ROOM.phone : ROOM.wide
    return {
      mode: text.layout,
      fontSize: Math.round((18 * text.size) / 100),
      lineHeight: LINE_HEIGHTS[text.lineHeight],
      fontFamily: FONTS[text.font],
      fontFaces: BOOK_FONT_FACES,
      align: look.align === 'justify' ? 'justify' : 'left',
      margin: Math.round(MARGINS[text.margins] * (phone ? 0.75 : 1)),
      top: room.top,
      bottom: text.layout === 'paged' ? room.bottom : room.bottom + 40,
      background: ground.background,
      color: ground.color,
      dark: ground.scheme === 'dark',
    }
  }, [text, look.align, ground, phone])
  const layoutRef = useRef(layout)
  layoutRef.current = layout

  // ── Position ──

  const chars = useMemo(() => epub?.chapters.map((c) => c.chars) ?? [], [epub])
  const pageCount = book?.page_count ?? 1
  // A screen holds more than one of the book's pages: one gone to (a bookmark, the slider) is
  // the one shown, until the reader moves on
  const [pinnedPage, setPinnedPage] = useState<number | null>(null)
  const currentPage =
    pinnedPage ?? pageAt(overallFraction(chars, pos), pageCount)

  /** Reads where the view is, after it moved. */
  const syncPosition = useCallback(() => {
    const view = viewRef.current
    if (!view || !epub) return
    const at = view.position()
    setPinnedPage(null)
    setPos(at)
    setAtBookEnd(at.chapter === epub.chapters.length - 1 && view.atEnd())
  }, [epub])

  // The whole book goes into the frame once, at the place to start from
  useEffect(() => {
    const frame = frameRef.current
    if (!epub || !frame) return
    let cancelled = false
    const view = new BookView(frame, {
      onTap: (zone) => handlers.current.tap(zone),
      onLink: (href, external, chapter) =>
        handlers.current.link(href, external, chapter),
      onKey: (e) => handlers.current.key(e),
      onSwipe: (towards) => handlers.current.swipe(towards),
      onWheel: (forward) => handlers.current.wheel(forward),
      onPointerMove: (e) => {
        if (e.pointerType === 'mouse') handlers.current.reveal()
      },
      onMove: () => handlers.current.sync(),
    })
    viewRef.current = view
    const start = startRef.current ?? { chapter: 0, fraction: 0 }
    void (async () => {
      const html = await epub.bookDocument()
      if (cancelled) return
      await view.load(html, layoutRef.current, start)
      if (cancelled) return
      openedAt.current = formatLocator(view.position())
      syncPosition()
      if (initialPage !== undefined) setPinnedPage(initialPage)
      setShown(true)
    })().catch((err) => {
      console.error('Failed to lay out the book:', err)
      if (!cancelled) setError('The book couldn’t be laid out.')
    })
    return () => {
      cancelled = true
      view.destroy()
      viewRef.current = null
    }
    // The page asked for counts once, when the book opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epub])

  // New type, colours or layout: the same place, set again
  const firstLayout = useRef(true)
  useEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false
      return
    }
    viewRef.current?.setLayout(layout)
    syncPosition()
  }, [layout, syncPosition])

  // ── Saving ──

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!book || !shown || ended) return
    // Opening isn't reading: a place set on another screen stays as it was saved until the
    // reader moves (this screen's pages start a little before it)
    if (!atBookEnd && formatLocator(pos) === openedAt.current) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      updateProgress(
        bookId,
        atBookEnd ? pageCount : currentPage,
        atBookEnd,
        formatLocator(pos),
      ).catch(() => {})
    }, 700)
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [book, bookId, shown, ended, pos, atBookEnd, currentPage, pageCount])

  // ── Moving ──

  const currentIndex = siblings.findIndex((b) => b.id === bookId)
  const prevBook =
    currentIndex > 0
      ? siblings[currentIndex - 1]
      : currentIndex === 0
        ? partBookAsBook(partBooks.prev, partBooks.story)
        : null
  const nextBook =
    currentIndex >= 0 && currentIndex < siblings.length - 1
      ? siblings[currentIndex + 1]
      : currentIndex >= 0 && currentIndex === siblings.length - 1
        ? partBookAsBook(partBooks.next, partBooks.story)
        : null

  const finish = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    setEnded(true)
    updateProgress(
      bookId,
      pageCount,
      true,
      formatLocator({ chapter: chars.length - 1, fraction: 1 }),
    ).catch(() => {})
  }, [bookId, pageCount, chars.length])

  const goForward = useCallback(() => {
    const view = viewRef.current
    if (!view || !shown) return
    // The last screen of the book turned is the book finished
    if (!view.next()) finish()
  }, [shown, finish])

  const goBackward = useCallback(() => {
    if (ended) {
      setEnded(false)
      return
    }
    viewRef.current?.previous()
  }, [ended])

  /** To a page of the book, as the slider and bookmarks count them. */
  const goToPage = useCallback(
    (page: number) => {
      viewRef.current?.goTo(positionAt(chars, pageStart(page, pageCount)))
      setPinnedPage(page)
    },
    [chars, pageCount],
  )

  /**
   * Keys go back to the text after a jump from a panel: the panel hands focus back to its
   * toolbar button, whose arrow keys would move along the toolbar instead of turning pages.
   */
  const focusText = useCallback(() => {
    window.setTimeout(() => frameRef.current?.contentWindow?.focus(), 80)
  }, [])

  const goToEntry = useCallback(
    (entry: { chapter: number; fragment: string }) => {
      const view = viewRef.current
      if (entry.chapter < 0 || !view) return
      if (!view.goToElement(entry.chapter, entry.fragment)) {
        view.goTo({ chapter: entry.chapter, fraction: 0 })
      }
    },
    [],
  )

  const openBook = useCallback(
    (target: Book | null) => {
      if (target)
        navigate({
          to: '/read/$bookId',
          params: { bookId: target.id },
          replace: true,
        })
    },
    [navigate],
  )

  // ── The controls ──

  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const uiHovered = useRef(false)
  const overlayOpenRef = useRef(overlayOpen)
  overlayOpenRef.current = overlayOpen
  /** The controls, for a moment: they step back unless the pointer or a panel holds them. */
  const reveal = useCallback(() => {
    setShowUI(true)
    if (hideTimer.current) clearTimeout(hideTimer.current)
    if (!uiHovered.current) {
      hideTimer.current = setTimeout(() => {
        if (!overlayOpenRef.current) setShowUI(false)
      }, 3000)
    }
  }, [])
  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    },
    [],
  )
  // The book opens with the controls showing, then they step back for the text
  useEffect(() => {
    if (shown) reveal()
  }, [shown, reveal])
  const holdChrome = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      uiHovered.current = true
      if (hideTimer.current) clearTimeout(hideTimer.current)
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      uiHovered.current = false
      reveal()
    },
  }

  const rtl = epub?.rtl ?? false

  // Keys, from the page and from inside the frame
  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (!book || overlayOpen || e.defaultPrevented) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (useAppStore.getState().commandPaletteOpen) return
      const target = e.target instanceof Element ? e.target : null
      if (target?.closest('input, textarea, select, [contenteditable="true"]'))
        return
      const dialog = target?.closest('[role="dialog"], [role="alertdialog"]')
      if (dialog && dialog.id !== 'book-end') return

      const forward =
        (e.key === ' ' && !e.shiftKey) ||
        e.key === 'PageDown' ||
        e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
      const backward =
        (e.key === ' ' && e.shiftKey) ||
        e.key === 'PageUp' ||
        e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')

      if (ended) {
        if (e.repeat) return
        const onControl = !!target?.closest('button, a, [role="button"]')
        if (forward && nextBook && !(e.key === ' ' && onControl)) {
          e.preventDefault()
          openBook(nextBook)
        } else if (backward || e.key === 'Escape') {
          e.preventDefault()
          setEnded(false)
        }
        return
      }
      if (forward) {
        e.preventDefault()
        goForward()
        return
      }
      if (backward) {
        e.preventDefault()
        goBackward()
        return
      }
      switch (e.key) {
        case 'ArrowDown':
        case 'ArrowUp':
          if (layoutRef.current.mode === 'scroll') {
            e.preventDefault()
            viewRef.current?.nudge(e.key === 'ArrowDown' ? 64 : -64)
          }
          break
        case 'Home':
          e.preventDefault()
          viewRef.current?.goTo({ chapter: 0, fraction: 0 })
          break
        case 'b':
        case 'B':
          e.preventDefault()
          toggleBookmarkRef.current()
          break
        case 'f':
        case 'F':
          e.preventDefault()
          toggleFullscreen()
          break
        case '[':
          openBook(prevBook)
          break
        case ']':
          openBook(nextBook)
          break
        case 'Escape':
          exit.leave()
          break
      }
    },
    [
      book,
      overlayOpen,
      rtl,
      ended,
      nextBook,
      prevBook,
      openBook,
      goForward,
      goBackward,
      toggleFullscreen,
      navigate,
      exit.leave,
    ],
  )
  useEffect(() => {
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [handleKey])

  // What the frame reports, handled with the latest state
  const handlers = useRef({
    tap: (_zone: 'back' | 'middle' | 'forward') => {},
    link: (_href: string, _external: boolean, _chapter: number) => {},
    key: (_e: KeyboardEvent) => {},
    swipe: (_towards: 'left' | 'right') => {},
    wheel: (_forward: boolean) => {},
    reveal: () => {},
    sync: () => {},
  })
  handlers.current = {
    tap: (zone) => {
      if (zone === 'middle' || layoutRef.current.mode === 'scroll') {
        setShowUI((s) => !s)
        return
      }
      // Right to left, the left of the page goes on
      if ((zone === 'forward') !== rtl) goForward()
      else goBackward()
    },
    link: (href, external, chapter) => {
      if (external) {
        window.open(href, '_blank', 'noopener,noreferrer')
        return
      }
      const to = epub?.resolveLink(chapter, href)
      if (to) goToEntry(to)
    },
    key: handleKey,
    swipe: (towards) => {
      if ((towards === 'left') !== rtl) goForward()
      else goBackward()
    },
    wheel: (forward) => (forward ? goForward() : goBackward()),
    reveal,
    sync: syncPosition,
  }

  // ── Bookmarks ──

  const pageBookmarked = bookmarks.some((b) => b.page === currentPage)
  const handleAddBookmark = async () => {
    if (addingBookmark) return
    setAddingBookmark(true)
    try {
      const bm = await createBookmark(bookId, currentPage)
      setBookmarks((prev) => [
        ...prev.filter((b) => b.id !== bm.id && b.page !== bm.page),
        bm,
      ])
    } catch {
    } finally {
      setAddingBookmark(false)
    }
  }
  const handleDeleteBookmark = async (id: string) => {
    try {
      await deleteBookmark(id)
      setBookmarks((prev) => prev.filter((b) => b.id !== id))
    } catch {}
  }
  const toggleBookmarkRef = useRef<() => void>(() => {})
  toggleBookmarkRef.current = () => {
    const mark = bookmarks.find((b) => b.page === currentPage)
    if (mark) void handleDeleteBookmark(mark.id)
    else void handleAddBookmark()
  }

  // ── Showing ──

  const tocHere = useMemo(() => {
    if (!epub) return -1
    // The last entry at or before the place read
    let here = -1
    epub.toc.forEach((entry, i) => {
      if (entry.chapter >= 0 && entry.chapter <= pos.chapter) here = i
    })
    return here
  }, [epub, pos.chapter])
  const chapterLabel = tocHere >= 0 ? epub?.toc[tocHere].label : null

  if (error) {
    return (
      <div className="flex h-dvh items-center justify-center p-6">
        <Card className="w-full max-w-sm gap-4">
          <Heading level={4} as="h1">
            This book couldn’t be opened
          </Heading>
          <p className="m-0 text-sm text-muted-foreground">{error}</p>
          <Button variant="secondary" onClick={() => window.history.back()}>
            <ArrowLeftIcon />
            Back
          </Button>
        </Card>
      </div>
    )
  }

  const progressPct = Math.round(overallFraction(chars, pos) * 100)
  const place = `${chapterLabel ? `${chapterLabel} · ` : ''}${currentPage} of ${pageCount}`
  const hasContents = (epub?.toc.length ?? 0) > 0

  return (
    <ReaderGround
      ground={ground}
      className="relative h-dvh overflow-hidden"
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') reveal()
      }}
      // Tabbing to a control shows the controls; a click into the text doesn't
      onFocusCapture={(e) => {
        if (e.target !== frameRef.current) setShowUI(true)
      }}
    >
      {book && (
        <ChromeReveal shown={showUI} edge="top" {...holdChrome}>
          <ReaderHeader
            book={book}
            detail={chapterLabel}
            actions={
              <>
                <BookmarksAction
                  count={bookmarks.length}
                  pageBookmarked={pageBookmarked}
                  open={showBookmarks}
                  onClick={() => {
                    setShowToc(false)
                    setShowBookmarks((p) => !p)
                  }}
                />
                {document.fullscreenEnabled && (
                  <FullscreenAction
                    fullscreen={fullscreen}
                    onClick={toggleFullscreen}
                  />
                )}
                <TextSettings
                  open={settingsOpen}
                  onOpenChange={setSettingsOpen}
                  text={text}
                  onText={prefs.setText}
                  ground={groundId}
                  onGround={look.setGround}
                  align={look.align}
                  onAlign={look.setAlign}
                  keepScreenOn={prefs.keepScreenOn}
                  onKeepScreenOn={prefs.setKeepScreenOn}
                />
              </>
            }
          />
        </ChromeReveal>
      )}

      <BookmarksPanel
        open={showBookmarks}
        onOpenChange={setShowBookmarks}
        bookmarks={bookmarks}
        currentPage={currentPage}
        isCurrentPageBookmarked={pageBookmarked}
        adding={addingBookmark}
        onAddBookmark={handleAddBookmark}
        onDeleteBookmark={handleDeleteBookmark}
        onGoToPage={(page) => {
          goToPage(page)
          setShowBookmarks(false)
          focusText()
        }}
      />
      {epub && (
        <EpubTocPanel
          open={showToc}
          onOpenChange={setShowToc}
          entries={epub.toc}
          here={tocHere}
          pageOf={(entry) =>
            pageAt(
              overallFraction(chars, { chapter: entry.chapter, fraction: 0 }),
              pageCount,
            )
          }
          onGo={(entry) => {
            goToEntry(entry)
            setShowToc(false)
            focusText()
          }}
        />
      )}

      {/* The text: the whole book in one frame, turned a screen at a time or scrolled, inside
          the screen's safe areas (a notch, the home indicator). */}
      <div className="absolute inset-0 pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)]">
        <div className="relative size-full">
          <iframe
            ref={frameRef}
            title={book ? stripTitleZeros(book.title) : 'Book'}
            sandbox="allow-same-origin"
            className={cn(
              'absolute inset-0 block size-full border-0 transition-opacity duration-300 ease-(--ease)',
              shown ? 'opacity-100' : 'opacity-0',
            )}
          />
          {/* Scrolled to the very end: on to the next book */}
          {text.layout === 'scroll' && shown && atBookEnd && !ended && (
            <ChapterLink
              label={
                nextBook ? `Next: ${stripTitleZeros(nextBook.title)}` : 'Finish'
              }
              onClick={finish}
              className="pointer-events-none absolute inset-x-0 bottom-28 [&>*]:pointer-events-auto"
            />
          )}
          {!shown && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
              <Spinner />
              Opening the book…
            </div>
          )}
          {/* Where you are, quietly in the bottom margin, while the controls are away */}
          {book && shown && (
            <div
              className={cn(
                'pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-6 pt-6 font-mono text-[11px] tabular-nums transition-opacity duration-(--duration-reveal)',
                showUI && 'opacity-0',
              )}
              style={{
                paddingBottom: phone ? 36 : 30,
                // Text scrolling under it fades out first, so the line stays readable
                background:
                  text.layout === 'scroll'
                    ? `linear-gradient(to top, ${layout.background} 55%, transparent)`
                    : undefined,
              }}
              aria-hidden
            >
              <span className="truncate text-muted-foreground">
                {place}
                {progressPct > 0 && progressPct < 100 && (
                  <span className="max-sm:hidden"> · {progressPct}%</span>
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {book && (
        <ChromeReveal shown={showUI} edge="bottom" {...holdChrome}>
          <ReaderBottomBar
            book={book}
            currentPage={currentPage}
            direction={rtl ? 'rtl' : 'ltr'}
            prevBook={prevBook}
            nextBook={nextBook}
            goToPage={goToPage}
            goForward={goForward}
            goBackward={goBackward}
            place={place}
            leading={
              hasContents && (
                <ContentsAction
                  open={showToc}
                  onClick={() => {
                    setShowBookmarks(false)
                    setShowToc((p) => !p)
                  }}
                  className="shrink-0"
                />
              )
            }
          />
        </ChromeReveal>
      )}

      {/* The end of the book: the next one, or back to the series. */}
      {ended && book && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-background/70 p-6 backdrop-blur-sm"
          onClick={() => setEnded(false)}
        >
          <Card
            id="book-end"
            role="dialog"
            aria-labelledby="book-end-title"
            className="w-full max-w-sm gap-5"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            <Eyebrow as="p">End of {stripTitleZeros(book.title)}</Eyebrow>
            <Heading level={4} as="h2" id="book-end-title">
              {nextBook
                ? `Next: ${stripTitleZeros(nextBook.title)}`
                : 'That was the last one'}
            </Heading>
            {!nextBook && (
              <p className="m-0 text-sm text-muted-foreground">
                You've reached the end of what's here of this series.
              </p>
            )}
            <div className="flex flex-col gap-2">
              {nextBook && (
                <Button
                  autoFocus
                  nativeButton={false}
                  render={
                    <Link
                      to="/read/$bookId"
                      params={{ bookId: nextBook.id }}
                      replace
                    />
                  }
                >
                  Read {stripTitleZeros(nextBook.title)}
                  <ArrowRightIcon />
                </Button>
              )}
              <Button
                variant="secondary"
                nativeButton={false}
                render={
                  <Link
                    to="/series/$seriesId"
                    params={{ seriesId: book.series_id }}
                    replace
                    onClick={exit.onClick}
                  />
                }
              >
                Back to the series
              </Button>
              <Button variant="ghost" onClick={() => setEnded(false)}>
                Stay on this page
              </Button>
            </div>
          </Card>
        </div>
      )}
    </ReaderGround>
  )
}

function ChapterLink({
  label,
  onClick,
  className,
}: {
  label: string
  onClick: () => void
  className?: string
}) {
  return (
    <div className={cn('flex justify-center', className)}>
      <Button variant="secondary" size="sm" onClick={onClick}>
        {label}
      </Button>
    </div>
  )
}

/** The book's own table of contents, nested as it is; the part being read is raised. */
function EpubTocPanel({
  open,
  onOpenChange,
  entries,
  here,
  pageOf,
  onGo,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: EpubTocEntry[]
  here: number
  pageOf: (entry: EpubTocEntry) => number
  onGo: (entry: EpubTocEntry) => void
}) {
  const phone = useIsPhone()
  return (
    <Drawer
      side={phone ? 'bottom' : 'right'}
      open={open}
      onOpenChange={onOpenChange}
    >
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Contents</DrawerTitle>
          <DrawerDescription>The chapters in this book.</DrawerDescription>
        </DrawerHeader>
        <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
          {entries.map((entry, i) => (
            <li key={i}>
              <button
                type="button"
                disabled={entry.chapter < 0}
                aria-current={i === here ? 'true' : undefined}
                onClick={() => onGo(entry)}
                className="flex min-h-(--control-h) w-full cursor-pointer items-center gap-4 rounded-button px-3 text-left material-row focus-ring disabled:cursor-default disabled:opacity-50"
                style={{ paddingInlineStart: `${0.75 + entry.depth * 1}rem` }}
              >
                <span className="min-w-0 flex-1 truncate text-sm">
                  {entry.label}
                </span>
                {entry.chapter >= 0 && (
                  <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                    p. {pageOf(entry)}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
      </DrawerContent>
    </Drawer>
  )
}
