import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Switch,
  ToggleGroup,
  ToggleGroupItem,
} from '@zonsh/ui'
import type { ReactNode } from 'react'
import {
  GROUNDS,
  NOVEL_GROUNDS,
  type GroundId,
  type TextAlign,
} from '@/lib/reader-look'
import type { TextPrefs } from '@/lib/reader-store'
import { useIsPhone } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import { canKeepScreenOn } from './ReaderTopBar'

/** Text sizes, as percentages of 18px. */
export const TEXT_SIZES = [80, 90, 100, 110, 120, 135, 150, 170]

interface TextSettingsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  text: TextPrefs
  onText: (text: Partial<TextPrefs>) => void
  ground: GroundId
  onGround: (ground: GroundId) => void
  align: TextAlign
  onAlign: (align: TextAlign) => void
  keepScreenOn: boolean
  onKeepScreenOn: (on: boolean) => void
}

/**
 * How a novel is set, behind an "Aa" in the top bar: the ground, the typeface and its size, line
 * spacing, margins, alignment, and pages or a scroll. Each change shows at once, behind the panel.
 * A popover beside its button on a wide screen; a bottom sheet a thumb can reach on a phone.
 */
export function TextSettings(props: TextSettingsProps) {
  const phone = useIsPhone()
  const glyph = (
    <span aria-hidden className="font-heading text-base leading-none">
      A<span className="text-xs">a</span>
    </span>
  )
  const trigger = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Text and page settings"
      aria-pressed={props.open}
    />
  )
  if (phone) {
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Text and page settings"
          aria-pressed={props.open}
          onClick={() => props.onOpenChange(!props.open)}
        >
          {glyph}
        </Button>
        <Drawer
          side="bottom"
          open={props.open}
          onOpenChange={props.onOpenChange}
        >
          <DrawerContent>
            <DrawerHeader className="sr-only">
              <DrawerTitle>Text and page</DrawerTitle>
            </DrawerHeader>
            <Choices {...props} />
          </DrawerContent>
        </Drawer>
      </>
    )
  }
  return (
    <Popover open={props.open} onOpenChange={props.onOpenChange}>
      <PopoverTrigger render={trigger}>{glyph}</PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[22rem] max-w-[calc(100vw-1rem)]"
      >
        <PopoverTitle className="sr-only">Text and page</PopoverTitle>
        <Choices {...props} />
      </PopoverContent>
    </Popover>
  )
}

function Choices({
  text,
  onText,
  ground,
  onGround,
  align,
  onAlign,
  keepScreenOn,
  onKeepScreenOn,
}: TextSettingsProps) {
  const sizeIndex = Math.max(
    0,
    TEXT_SIZES.findIndex((s) => s >= text.size),
  )
  return (
    <div className="flex flex-col gap-5 pb-2">
      {/* The grounds, each shown as a page with a letter on it */}
      <div
        role="radiogroup"
        aria-label="Page colour"
        className="grid grid-cols-4 gap-2"
      >
        {NOVEL_GROUNDS.map((id) => {
          const g = GROUNDS[id]
          const on = id === ground
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onGround(id)}
              className="group flex cursor-pointer flex-col items-center gap-1.5 rounded-button p-1 focus-ring"
            >
              <span
                className={cn(
                  'flex h-12 w-full items-center justify-center rounded-button border font-heading text-lg transition-shadow duration-(--duration-fast)',
                  on
                    ? 'border-transparent ring-2 ring-primary ring-offset-2 ring-offset-popover'
                    : 'border-border group-hover:border-foreground/30',
                )}
                style={{ background: g.background, color: g.color }}
                aria-hidden
              >
                Aa
              </span>
              <span
                className={cn(
                  'text-xs',
                  on ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {g.label}
              </span>
            </button>
          )
        })}
      </div>

      <Row label="Text size">
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Smaller text"
            disabled={sizeIndex <= 0}
            onClick={() => onText({ size: TEXT_SIZES[sizeIndex - 1] })}
            className="font-heading text-xs"
          >
            A
          </Button>
          <span className="w-12 text-center font-mono text-xs text-muted-foreground tabular-nums">
            {text.size}%
          </span>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Larger text"
            disabled={sizeIndex >= TEXT_SIZES.length - 1}
            onClick={() => onText({ size: TEXT_SIZES[sizeIndex + 1] })}
            className="font-heading text-lg"
          >
            A
          </Button>
        </div>
      </Row>

      <Segments
        label="Typeface"
        value={text.font}
        onChange={(font) => onText({ font })}
        options={[
          ['serif', 'Licht', 'font-heading'],
          ['sans', 'Licht Sans', 'font-sans'],
          ['book', 'Original'],
        ]}
      />
      <Segments
        label="Line spacing"
        value={text.lineHeight}
        onChange={(lineHeight) => onText({ lineHeight })}
        options={[
          ['tight', 'Tight'],
          ['normal', 'Normal'],
          ['loose', 'Loose'],
        ]}
      />
      <Segments
        label="Margins"
        value={text.margins}
        onChange={(margins) => onText({ margins })}
        options={[
          ['narrow', 'Narrow'],
          ['normal', 'Normal'],
          ['wide', 'Wide'],
        ]}
      />
      <Segments
        label="Alignment"
        value={align}
        onChange={onAlign}
        options={[
          ['left', 'Ragged'],
          ['justify', 'Justified'],
        ]}
      />
      <Segments
        label="Layout"
        value={text.layout}
        onChange={(layout) => onText({ layout })}
        options={[
          ['paged', 'Pages'],
          ['scroll', 'Scroll'],
        ]}
      />
      {canKeepScreenOn && (
        <label className="flex cursor-pointer items-center justify-between gap-4 text-sm">
          Keep the screen on
          <Switch checked={keepScreenOn} onCheckedChange={onKeepScreenOn} />
        </label>
      )}
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  )
}

function Segments<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: Array<[T, string, string?]>
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm">{label}</span>
      <ToggleGroup
        aria-label={label}
        value={[value]}
        onValueChange={(v) => v[0] && onChange(v[0] as T)}
        className="w-full [&>*]:flex-1"
      >
        {options.map(([v, text, className]) => (
          <ToggleGroupItem key={v} value={v} className={className}>
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
