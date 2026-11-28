import {
  Badge,
  BadgeAnchor,
  Button,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@zonsh/ui'
import {
  BookmarkIcon,
  CollapseIcon,
  Columns2Icon,
  ExpandIcon,
  FitHeightIcon,
  FitWidthIcon,
  ListIcon,
  PageIcon,
  PagesIcon,
  SettingsIcon,
  SunIcon,
  SwapHorizontalIcon,
} from 'licht-icons/react'
import type { BookDetail } from '@/lib/api'
import type { FitMode, ReadDirection, ReadMode } from '@/lib/reader-store'
import {
  GROUNDS,
  mangaGround,
  type MangaGroundId,
  MANGA_GROUNDS,
  PAGE_BRIGHTNESS,
  type PageBrightness,
} from '@/lib/reader-look'
import { ReaderHeader } from './ReaderChrome'

interface ReaderTopBarProps {
  book: BookDetail
  /** The chapter the page is in, where the book says. */
  chapter?: string | null
  bookmarkCount: number
  pageBookmarked: boolean
  bookmarksOpen: boolean
  readMode: ReadMode
  fitMode: FitMode
  direction: ReadDirection
  ground: MangaGroundId
  brightness: PageBrightness
  onBrightness: (value: PageBrightness) => void
  onBookmarks: () => void
  onReadMode: (mode: ReadMode) => void
  onFitMode: (mode: FitMode) => void
  onDirection: (direction: ReadDirection) => void
  onGround: (ground: MangaGroundId) => void
  onSettingsOpenChange: (open: boolean) => void
  keepScreenOn: boolean
  onKeepScreenOn: (on: boolean) => void
  fullscreen: boolean
  /** Absent where the browser can't go full screen (iPhone Safari). */
  onFullscreen?: () => void
}

/** Phones keep the screen on through the Screen Wake Lock API, where it exists. */
export const canKeepScreenOn =
  typeof navigator !== 'undefined' && 'wakeLock' in navigator

/** The comic reader's top bar: the book, then bookmarks, full screen and settings. */
export function ReaderTopBar({
  book,
  chapter,
  bookmarkCount,
  pageBookmarked,
  bookmarksOpen,
  readMode,
  fitMode,
  direction,
  ground,
  brightness,
  onBrightness,
  onBookmarks,
  onReadMode,
  onFitMode,
  onDirection,
  onGround,
  onSettingsOpenChange,
  keepScreenOn,
  onKeepScreenOn,
  fullscreen,
  onFullscreen,
}: ReaderTopBarProps) {
  return (
    <ReaderHeader
      book={book}
      detail={chapter}
      actions={
        <>
          <BookmarksAction
            count={bookmarkCount}
            pageBookmarked={pageBookmarked}
            open={bookmarksOpen}
            onClick={onBookmarks}
          />
          {onFullscreen && (
            <FullscreenAction fullscreen={fullscreen} onClick={onFullscreen} />
          )}
          <Menu onOpenChange={onSettingsOpenChange}>
            <MenuTrigger
              render={<Button variant="ghost" size="icon" />}
              aria-label="Reader settings"
            >
              <SettingsIcon />
            </MenuTrigger>
            <MenuContent
              align="end"
              className="max-h-[min(40rem,80dvh)] min-w-60 overflow-y-auto"
            >
              <MenuGroup>
                <MenuGroupLabel>Reading mode</MenuGroupLabel>
                <MenuRadioGroup
                  value={readMode}
                  onValueChange={(value) => onReadMode(value as ReadMode)}
                >
                  <MenuRadioItem value="scroll">
                    <PagesIcon />
                    Scroll
                  </MenuRadioItem>
                  <MenuRadioItem value="single">
                    <PageIcon />
                    Single page
                  </MenuRadioItem>
                  <MenuRadioItem value="double">
                    <Columns2Icon />
                    Two pages
                  </MenuRadioItem>
                </MenuRadioGroup>
              </MenuGroup>
              <MenuSeparator />
              <MenuGroup>
                <MenuGroupLabel>Page size</MenuGroupLabel>
                <MenuRadioGroup
                  value={fitMode}
                  onValueChange={(value) => onFitMode(value as FitMode)}
                >
                  <MenuRadioItem value="width">
                    <FitWidthIcon />
                    Fit width
                  </MenuRadioItem>
                  <MenuRadioItem value="height">
                    <FitHeightIcon />
                    Fit height
                  </MenuRadioItem>
                  <MenuRadioItem value="original">
                    <ExpandIcon />
                    Original size
                  </MenuRadioItem>
                </MenuRadioGroup>
              </MenuGroup>
              <MenuSeparator />
              <MenuGroup>
                <MenuGroupLabel>Direction · this series</MenuGroupLabel>
                <MenuRadioGroup
                  value={direction}
                  onValueChange={(value) => onDirection(value as ReadDirection)}
                >
                  <MenuRadioItem value="ltr">
                    <SwapHorizontalIcon />
                    Left to right
                  </MenuRadioItem>
                  <MenuRadioItem value="rtl">
                    <SwapHorizontalIcon className="-scale-x-100" />
                    Right to left
                  </MenuRadioItem>
                </MenuRadioGroup>
              </MenuGroup>
              <MenuSeparator />
              <MenuGroup>
                <MenuGroupLabel>Background</MenuGroupLabel>
                <MenuRadioGroup
                  value={ground}
                  onValueChange={(value) => onGround(value as MangaGroundId)}
                >
                  {MANGA_GROUNDS.map((id) => (
                    <MenuRadioItem key={id} value={id}>
                      <span
                        aria-hidden
                        className="size-4 shrink-0 rounded-full border border-border"
                        style={{ background: mangaGround(id).background }}
                      />
                      {id === 'paper' ? 'Light' : mangaGround(id).label}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuGroup>
              <MenuSeparator />
              <MenuGroup>
                <MenuGroupLabel>Page brightness</MenuGroupLabel>
                <MenuRadioGroup
                  value={String(brightness)}
                  onValueChange={(value) =>
                    onBrightness(Number(value) as PageBrightness)
                  }
                >
                  {PAGE_BRIGHTNESS.map((value) => (
                    <MenuRadioItem key={value} value={String(value)}>
                      <span
                        aria-hidden
                        className="size-4 shrink-0 rounded-full border border-border"
                        style={{
                          background: GROUNDS.paper.background,
                          filter: `brightness(${value}%)`,
                        }}
                      />
                      {value === 100 ? 'Full' : `Dimmed to ${value}%`}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuGroup>
              {canKeepScreenOn && (
                <>
                  <MenuSeparator />
                  <MenuCheckboxItem
                    checked={keepScreenOn}
                    onCheckedChange={onKeepScreenOn}
                  >
                    <SunIcon />
                    Keep the screen on
                  </MenuCheckboxItem>
                </>
              )}
            </MenuContent>
          </Menu>
        </>
      }
    />
  )
}

/** This book's bookmarks; filled when the page shown has one. */
export function BookmarksAction({
  count,
  pageBookmarked,
  open,
  onClick,
}: {
  count: number
  pageBookmarked: boolean
  open: boolean
  onClick: () => void
}) {
  return (
    <BadgeAnchor>
      <Button
        variant="ghost"
        size="icon"
        aria-label={
          count
            ? `Bookmarks, ${count}${pageBookmarked ? ', this page is bookmarked' : ''}`
            : 'Bookmarks'
        }
        aria-pressed={open}
        onClick={onClick}
      >
        <BookmarkIcon className={pageBookmarked ? 'fill-current' : undefined} />
      </Button>
      <Badge size="sm" count={count} variant="secondary" aria-hidden />
    </BadgeAnchor>
  )
}

export function ContentsAction({
  open,
  onClick,
  className,
}: {
  open: boolean
  onClick: () => void
  className?: string
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Contents"
      aria-pressed={open}
      onClick={onClick}
      className={className}
    >
      <ListIcon />
    </Button>
  )
}

/** Full screen, on a wide screen; a phone's reader is full screen already. */
export function FullscreenAction({
  fullscreen,
  onClick,
}: {
  fullscreen: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={fullscreen ? 'Leave full screen' : 'Full screen'}
      aria-pressed={fullscreen}
      onClick={onClick}
      className="max-md:hidden"
    >
      {fullscreen ? <CollapseIcon /> : <ExpandIcon />}
    </Button>
  )
}
