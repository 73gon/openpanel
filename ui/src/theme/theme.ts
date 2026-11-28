import { themePresetFromColor } from '@zonsh/ui/theme'

/**
 * OpenPanel's look, on top of zon/ui: warm paper greys, subtle corners, and one colour, the
 * reader's choice among a few. The colours sit away from every hue that already means something in
 * the app — blue and green on the covers' progress line, amber and red for status, the category
 * tones in Statistics — by being darker and duller than all of them, so a chosen row or a primary
 * button never reads as a status. (Indigo was tried and left out: in dark it is a second info blue.)
 *
 * Plain code (no React), so the Vite config can build the stylesheet from it: vite/openpanel-theme.ts
 * writes every colour's tokens under `[data-accent="…"]`, and public/theme.js sets the attribute
 * before the first paint. Keep the ids and ACCENT_KEY in step with theme.js.
 */
export const ACCENTS = [
  // In dark the system lifts each colour for contrast; brass and plum are set by hand there, a
  // step calmer than the lift (the council's checks: brass 9.6:1, plum a dusty mauve, not pink).
  {
    id: 'brass',
    label: 'Brass',
    color: '#a8845a',
    // What the theme renders in light (the generated fill), for the colour's swatch.
    light: '#513103',
    dark: { fill: '#ceaa80', hover: '#d8b68e', pressed: '#bf9b71' },
  },
  {
    id: 'plum',
    label: 'Plum',
    color: '#6b2d5c',
    light: '#642655',
    dark: { fill: '#c99aba', hover: '#d4a8c5', pressed: '#b98aaa' },
  },
  {
    id: 'ink',
    label: 'Ink',
    color: '#3b3631',
    light: '#2c2824',
    dark: { fill: '#d3cec8', hover: '#ddd9d3', pressed: '#c4bfb9' },
  },
] as const satisfies readonly {
  id: string
  label: string
  color: string
  light: string
  dark: { fill: string; hover: string; pressed: string }
}[]

export type AccentId = (typeof ACCENTS)[number]['id']

export const DEFAULT_ACCENT: AccentId = 'brass'

/** Where the reader's colour is kept (localStorage). */
export const ACCENT_KEY = 'openpanel-accent'

export const THEME_OPTIONS = { neutral: 'warm', corners: 'subtle' } as const

export function accentPreset(id: AccentId) {
  const accent = ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
  return themePresetFromColor(accent.color, THEME_OPTIONS)
}

export function isAccent(value: unknown): value is AccentId {
  return ACCENTS.some((a) => a.id === value)
}
