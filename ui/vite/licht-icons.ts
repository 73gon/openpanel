import type { Plugin } from 'vite'

/**
 * zon/ui draws every icon from one module, @zonsh/ui/dist/lib/icons.js, which imports them from
 * lucide-react. This plugin rewrites that module so the components draw Licht Icons instead, the
 * set drawn with Licht's own pen, matching the type. Each Licht icon keeps Lucide's class names
 * (zon/ui's stylesheet keys on a few, such as the menu chevron that turns) and Lucide's 24px
 * default size. A name with no Licht drawing (the Markdown editor's heading and table glyphs)
 * stays Lucide's; OpenPanel never shows those.
 */
const LICHT_FOR_LUCIDE: Record<string, string> = {
  Airplay: 'Monitor',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowLeftRight: 'SwapHorizontal',
  ArrowRight: 'ArrowRight',
  ArrowUp: 'ArrowUp',
  ArrowUpRight: 'ArrowUpRight',
  AudioLines: 'Waveform',
  Bold: 'Bold',
  Brain: 'Brain',
  Calendar: 'Calendar',
  Captions: 'Captions',
  CaptionsOff: 'CaptionsOff',
  Check: 'Check',
  ChevronDown: 'ChevronDown',
  ChevronLeft: 'ChevronLeft',
  ChevronRight: 'ChevronRight',
  ChevronUp: 'ChevronUp',
  ChevronsUpDown: 'ChevronsUpDown',
  CircleAlert: 'Alert',
  CircleCheck: 'CheckCircle',
  CircleDashed: 'Hourglass',
  CircleDot: 'DotCircle',
  Clock: 'Clock',
  Code: 'Code',
  Columns3: 'Columns3',
  Copy: 'Copy',
  Download: 'Download',
  Ellipsis: 'More',
  ExternalLink: 'ArrowUpRight',
  File: 'File',
  FileText: 'File',
  FileVideo: 'Film',
  FileWarning: 'FileWarning',
  GalleryVerticalEnd: 'Pages',
  GripHorizontal: 'GripHorizontal',
  Grip: 'GripSquare',
  GripVertical: 'GripVertical',
  Image: 'Image',
  Info: 'Info',
  Italic: 'Italic',
  Languages: 'Translate',
  LayoutGrid: 'Grid',
  Link: 'Link',
  ListChecks: 'ListChecks',
  List: 'List',
  ListOrdered: 'List',
  ListTree: 'Tree',
  LoaderCircle: 'Loader',
  Maximize: 'Expand',
  Menu: 'Menu',
  Minimize: 'Collapse',
  Minus: 'Minus',
  Moon: 'Moon',
  MoveHorizontal: 'StretchHorizontal',
  Music: 'Waveform',
  PanelLeft: 'Sidebar',
  Paperclip: 'Attach',
  Pause: 'Pause',
  Pencil: 'Pencil',
  PictureInPicture2: 'Pip',
  Play: 'Play',
  Plus: 'Plus',
  Printer: 'Printer',
  RotateCcw: 'RefreshCcw',
  RotateCw: 'RefreshCw',
  Search: 'Search',
  SkipForward: 'SkipForward',
  Square: 'Stop',
  Star: 'Star',
  Strikethrough: 'Strikethrough',
  Sun: 'Sun',
  Table: 'Table',
  Trash2: 'Trash',
  TriangleAlert: 'Warning',
  Unlink: 'Unlink',
  Upload: 'Upload',
  VideoOff: 'VideoOff',
  Volume1: 'VolumeLow',
  Volume2: 'VolumeHigh',
  VolumeX: 'VolumeOff',
  WandSparkles: 'Sparkle',
  Wrench: 'Wrench',
  X: 'Close',
  ZoomIn: 'ZoomIn',
  ZoomOut: 'ZoomOut',
}

const kebab = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Za-z])([0-9])/g, '$1-$2')
    .toLowerCase()

const ICONS_MODULE = /@zonsh[\\/]ui[\\/]dist[\\/]lib[\\/]icons\.js$/

/** zon/ui's icon module, drawing Licht in place of each Lucide icon it has a drawing for. */
function rewrite(code: string) {
  const names = code.match(/export\s*\{([^}]*)\}\s*from\s*"lucide-react"/)?.[1]
  if (!names) return undefined
  const all = names
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean)
  const kept = all.filter((n) => !LICHT_FOR_LUCIDE[n.replace(/Icon$/, '')])
  const drawn = all.filter((n) => LICHT_FOR_LUCIDE[n.replace(/Icon$/, '')])
  return [
    'import { createElement, forwardRef } from "react";',
    'import * as Licht from "licht-icons/react";',
    kept.length ? `export { ${kept.join(', ')} } from "lucide-react";` : '',
    'const licht = (Icon, cls) => forwardRef(function LichtIcon({ className, size = 24, strokeWidth, absoluteStrokeWidth, ...props }, ref) {',
    "  return createElement(Icon, { ref, size, className: className ? 'lucide ' + cls + ' ' + className : 'lucide ' + cls, ...props });",
    '});',
    ...drawn.map((n) => {
      const base = n.replace(/Icon$/, '')
      return `export const ${n} = licht(Licht.${LICHT_FOR_LUCIDE[base]}Icon, "lucide-${kebab(base)}");`
    }),
  ].join('\n')
}

export function lichtIcons(): Plugin {
  return {
    name: 'openpanel:licht-icons',
    enforce: 'pre',
    // In development Vite pre-bundles zon/ui with esbuild, past the transform below: the same
    // rewrite runs there.
    config: () => ({
      optimizeDeps: {
        esbuildOptions: {
          plugins: [
            {
              name: 'licht-icons',
              setup(build) {
                build.onLoad({ filter: ICONS_MODULE }, async (args) => {
                  const { readFile } = await import('node:fs/promises')
                  return {
                    contents: rewrite(await readFile(args.path, 'utf8')),
                    loader: 'js',
                  }
                })
              },
            },
          ],
        },
      },
    }),
    transform(code, id) {
      if (ICONS_MODULE.test(id.split('?')[0])) return rewrite(code)
    },
  }
}
