import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { fetchPreferences, updatePreferences } from './api'

/**
 * How the readers look, apart from the app: the ground a book is read on, and how a novel's lines
 * are aligned. The app's own light and dark don't decide it: a manga page wants a dark ground in
 * both (a white page on a near-white ground has no edge), and night reading wants text that is
 * softer than the app's white on black.
 *
 * Kept on the device and on the server under its own key (`readerLook`), beside the reader's
 * other choices (reader-store.ts).
 */

export type GroundId = 'paper' | 'sepia' | 'dark' | 'black'
export type MangaGroundId = 'paper' | 'dark' | 'black'
export type TextAlign = 'left' | 'justify'

export interface Ground {
  id: GroundId
  label: string
  /** The page. */
  background: string
  /** The text set on it. */
  color: string
  /** The scheme of the controls over it. */
  scheme: 'light' | 'dark'
}

/**
 * The four grounds, on the theme's warm neutral (hue 75). Paper is the app's light ground and ink;
 * the others are the reading screens' own. Contrast, text on ground: Paper about 17.5:1, Sepia
 * 10:1, Dark 12:1, Black 11:1 — night text stays well under the 20:1 of white on black, which
 * glares on an OLED screen in a dark room.
 */
export const GROUNDS: Record<GroundId, Ground> = {
  paper: {
    id: 'paper',
    label: 'Paper',
    background: 'oklch(0.99 0.008 75)',
    color: 'oklch(0.2 0.01 75)',
    scheme: 'light',
  },
  sepia: {
    id: 'sepia',
    label: 'Sepia',
    background: 'oklch(0.94 0.03 80)',
    color: 'oklch(0.33 0.035 60)',
    scheme: 'light',
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    background: 'oklch(0.22 0.008 75)',
    color: 'oklch(0.88 0.016 80)',
    scheme: 'dark',
  },
  black: {
    id: 'black',
    label: 'Black',
    background: 'oklch(0 0 0)',
    color: 'oklch(0.8 0.014 80)',
    scheme: 'dark',
  },
}

export const NOVEL_GROUNDS: GroundId[] = ['paper', 'sepia', 'dark', 'black']
export const MANGA_GROUNDS: MangaGroundId[] = ['dark', 'black', 'paper']

/**
 * The manga grounds are the novel's: one Dark for both readers (a white page still has an edge on
 * it, and opening a manga or a novel lands on the same screen), and Black as true black, for an
 * OLED phone at night and to match the app's own near-black.
 */
export function mangaGround(id: MangaGroundId): Ground {
  return GROUNDS[id]
}

/** How bright a manga page shows, in percent: a white page at night is the brightest thing there is. */
export const PAGE_BRIGHTNESS = [100, 85, 70, 55] as const
export type PageBrightness = (typeof PAGE_BRIGHTNESS)[number]

/** How a manga page fits the screen: kept apart for wide screens and phones. */
export type PageFit = 'width' | 'height' | 'original'

interface ReaderLookState {
  /** A novel's ground; null follows the app (Paper in light, Dark in dark) until one is picked. */
  ground: GroundId | null
  /** Behind manga pages. Dark by default, whatever the app is. */
  mangaGround: MangaGroundId
  /**
   * Ragged-right by default: a browser justifies a line at a time, which opens rivers between the
   * words that ragged lines (balanced with text-wrap: pretty) never have. Justified (and
   * hyphenated) for those who want the printed look.
   */
  align: TextAlign
  /** Manga pages, dimmed for the dark. */
  pageBrightness: PageBrightness
  /**
   * How a manga page fits a wide (landscape) screen: the whole page, by its height, unless the
   * reader picks otherwise there. A phone keeps its own fit (the reader's other settings).
   */
  wideFit: PageFit
  loaded: boolean
  setGround: (ground: GroundId) => void
  setMangaGround: (ground: MangaGroundId) => void
  setAlign: (align: TextAlign) => void
  setPageBrightness: (value: PageBrightness) => void
  setWideFit: (fit: PageFit) => void
  /** Once a session: the choices made on another device. */
  load: () => Promise<void>
}

const KEY = 'readerLook'

function save(state: ReaderLookState) {
  updatePreferences({
    [KEY]: {
      ground: state.ground,
      mangaGround: state.mangaGround,
      align: state.align,
      pageBrightness: state.pageBrightness,
      wideFit: state.wideFit,
    },
  }).catch(() => {})
}

const isGround = (v: unknown): v is GroundId =>
  v === 'paper' || v === 'sepia' || v === 'dark' || v === 'black'
const isMangaGround = (v: unknown): v is MangaGroundId =>
  v === 'paper' || v === 'dark' || v === 'black'
const isAlign = (v: unknown): v is TextAlign => v === 'left' || v === 'justify'
const isBrightness = (v: unknown): v is PageBrightness =>
  PAGE_BRIGHTNESS.includes(v as PageBrightness)
const isFit = (v: unknown): v is PageFit =>
  v === 'width' || v === 'height' || v === 'original'

export const useReaderLook = create<ReaderLookState>()(
  persist(
    (set, get) => ({
      ground: null,
      mangaGround: 'dark',
      align: 'left',
      pageBrightness: 100,
      wideFit: 'height',
      loaded: false,
      setGround: (ground) => {
        set({ ground })
        save(get())
      },
      setMangaGround: (mangaGround) => {
        set({ mangaGround })
        save(get())
      },
      setAlign: (align) => {
        set({ align })
        save(get())
      },
      setPageBrightness: (pageBrightness) => {
        set({ pageBrightness })
        save(get())
      },
      setWideFit: (wideFit) => {
        set({ wideFit })
        save(get())
      },
      load: async () => {
        if (get().loaded) return
        set({ loaded: true })
        try {
          const saved = (await fetchPreferences())[KEY] as
            | Record<string, unknown>
            | undefined
          if (!saved) return
          set({
            ...(isGround(saved.ground) ? { ground: saved.ground } : {}),
            ...(isMangaGround(saved.mangaGround)
              ? { mangaGround: saved.mangaGround }
              : {}),
            ...(isAlign(saved.align) ? { align: saved.align } : {}),
            ...(isBrightness(saved.pageBrightness)
              ? { pageBrightness: saved.pageBrightness }
              : {}),
            ...(isFit(saved.wideFit) ? { wideFit: saved.wideFit } : {}),
          })
        } catch {
          // Offline: the device's own choices hold
        }
      },
    }),
    {
      name: 'openpanel-reader-look',
      partialize: (s) => ({
        ground: s.ground,
        mangaGround: s.mangaGround,
        align: s.align,
        pageBrightness: s.pageBrightness,
        wideFit: s.wideFit,
      }),
    },
  ),
)
