import type { Plugin } from 'vite'
import { designCss } from '@zonsh/ui'
import { THEME_SELECTORS, themeFromPreset } from '@zonsh/ui/theme'
import { ACCENTS, DEFAULT_ACCENT, accentPreset } from '../src/theme/theme'
import { panelDesign } from '../src/theme/design'

const ID = 'virtual:openpanel-theme.css'

/**
 * `import 'virtual:openpanel-theme.css'`: OpenPanel's look as one stylesheet, built from
 * src/theme when the app is built. Each colour's tokens sit under `[data-accent="…"]` on <html>
 * (the default's also without the attribute), and the panel design under `[data-design="panel"]`.
 * public/theme.js sets both before the first paint, so the page never shows zon's grey first, and
 * it needs no inline script (the server's CSP runs scripts from 'self' only).
 */
export function openpanelTheme(): Plugin {
  return {
    name: 'openpanel:theme',
    resolveId: (id) => (id === ID ? '\0' + ID : undefined),
    load(id) {
      if (id !== '\0' + ID) return
      const out: string[] = []
      ACCENTS.forEach((accent, i) => {
        const css = themeFromPreset(accentPreset(accent.id)).css
        const on = `:root[data-accent="${accent.id}"]`
        const light = [on, `[data-accent="${accent.id}"] .theme-light`]
        const dark = [`${on}.dark`, `[data-accent="${accent.id}"] .theme-dark`]
        if (accent.id === DEFAULT_ACCENT) {
          light.unshift(':root:not([data-accent])')
          light.push(':root:not([data-accent]) .theme-light')
          dark.unshift(':root:not([data-accent]).dark')
          dark.push(':root:not([data-accent]) .theme-dark')
        }
        out.push(
          css
            // The shape is the same for every colour: written once, with the first.
            .replace(/\/\* ── Shape[\s\S]*?\n}\n/, i === 0 ? '$&' : '')
            .replace(
              selectorBlock(THEME_SELECTORS.light),
              `${light.join(',\n')} {`,
            )
            .replace(
              selectorBlock(THEME_SELECTORS.dark),
              `${dark.join(',\n')} {`,
            ),
        )
        if ('dark' in accent) {
          const { fill, hover, pressed } = accent.dark
          out.push(
            `${dark.filter((sel) => sel.startsWith(':root') && !sel.includes(' ')).join(',\n')} {\n  --primary-fill: ${fill};\n  --primary-fill-hover: ${hover};\n  --primary-fill-pressed: ${pressed};\n}`,
          )
        }
      })
      out.push(TUNING)
      out.push(designCss(panelDesign))
      return out.join('\n')
    },
  }
}

/**
 * Corrections on top of the generated tokens, the same for every colour. The selectors outrank the
 * colour blocks above (one more attribute or class).
 */
const TUNING = `
/* subtle halves zon's corners and rounds the smallest down to nothing (items 1px, checkboxes
   0px): keep them visibly round, in proportion with 6px buttons. */
:root[data-design] {
  --radius-item: 4px;
  --radius-checkbox: 3px;
  /* Cards a step rounder than buttons, not twice as round: 10px around 6px keys and 4px fields. */
  --radius-card: 10px;
}
/* zon/ui's older surface tokens (Skeleton, cards, popovers) that a colour preset leaves at zon's
   cool greys: derived from the preset's warm surfaces instead. */
:root[data-design] {
  --card: var(--field-surface);
  --popover: var(--control-menu);
  --secondary: var(--control-surface);
  --muted: var(--control-surface);
  --accent: var(--control-surface);
  --input: var(--field-edge);
}
:root[data-design].dark {
  --card: color-mix(in oklab, var(--background), var(--control-surface) 35%);
  --secondary: color-mix(in oklab, var(--background), var(--control-surface) 55%);
  --muted: color-mix(in oklab, var(--background), var(--control-surface) 75%);
  --accent: color-mix(in oklab, var(--background), var(--control-surface) 65%);
}
/* A flat primary: no embossed label. */
:root[data-design],
:root[data-design] .theme-dark,
:root[data-design] .theme-light {
  --primary-text-shadow: none;
}
/* The current row: a lighter wash on paper, a stronger one at night, so it reads the same. */
:root[data-design="panel"] {
  --design-row-current-bg: color-mix(in oklab, var(--primary-fill) 15%, var(--background));
}
/* Checked controls take the button's fill. zon/ui paints them in --primary, which at night is the
   lighter text tone: a checked switch then outshines the primary button beside it. */
:root[data-design="panel"] :is([data-slot="switch"], [data-slot="checkbox"], [data-slot="radio"])[data-checked] {
  background-color: var(--primary-fill);
}
:root[data-design="panel"].dark {
  /* Structure that shows on a near-black ground: hairlines about 1.3:1, field edges about 3:1. */
  --border: oklch(1 0.01 75 / 21%);
  /* Chart grid lines as the hairlines, not fainter. */
  --grid-line: var(--border);
  --field-edge: oklch(0.47 0.02 75);
  --design-row-current-bg: color-mix(in oklab, var(--primary-fill) 30%, var(--background));
  /* Night text a little softer than white on black (about 15:1, not 20:1). */
  --foreground: oklch(0.93 0.012 75);
}
`

/** A selector list as the preset CSS writes it, one selector a line, then " {". */
function selectorBlock(list: string) {
  const parts = list.split(',').map((s) => s.trim())
  const escaped = parts.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`(?<=^|\\n)${escaped.join(',\\s*')}\\s*\\{`)
}
