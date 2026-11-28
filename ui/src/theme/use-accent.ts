import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useTheme } from '@zonsh/ui'
import { ACCENT_KEY, DEFAULT_ACCENT, isAccent, type AccentId } from './theme'

const listeners = new Set<() => void>()

function read(): AccentId {
  const value = document.documentElement.getAttribute('data-accent')
  return isAccent(value) ? value : DEFAULT_ACCENT
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The reader's colour: kept in localStorage, applied as `data-accent` on <html> (see theme.ts). */
export function useAccent() {
  const accent = useSyncExternalStore(subscribe, read, () => DEFAULT_ACCENT)
  const setAccent = useCallback((next: AccentId) => {
    document.documentElement.setAttribute('data-accent', next)
    try {
      localStorage.setItem(ACCENT_KEY, next)
    } catch {
      // Private mode: the colour holds until the page is closed.
    }
    listeners.forEach((l) => l())
  }, [])
  return { accent, setAccent }
}

/**
 * Keeps `<meta name="theme-color">` at the page's own ground, so a phone's browser bar and an
 * installed app's title bar match it in every theme and colour. (ThemeProvider's own sync knows
 * only zon's grey tones; it is turned off in main.tsx.)
 */
export function useThemeColorMeta() {
  const { resolvedTheme } = useTheme()
  const { accent } = useAccent()
  useEffect(() => {
    const ground = getComputedStyle(document.documentElement)
      .getPropertyValue('--background')
      .trim()
    if (!ground) return
    // Through a canvas, so the meta gets a hex colour every browser's bar understands.
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return
    ctx.fillStyle = ground
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]:not([media])',
    )
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    meta.content = ctx.fillStyle
  }, [resolvedTheme, accent])
}
