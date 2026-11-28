import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * One setting: what it is and does on the left, its control on the right. When narrow, a switch
 * (`inline`) stays at the right of its text, as on a phone's own settings; any other control goes
 * under the text at full width, a segmented control's segments sharing it.
 */
export function SettingRow({
  title,
  description,
  first,
  inline,
  children,
}: {
  title: string
  description: ReactNode
  /** The first in its section, right under the label. */
  first?: boolean
  /** A small control (a switch) that stays beside the text at every width. */
  inline?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'grid items-center gap-x-8 gap-y-3',
        inline
          ? 'grid-cols-[minmax(0,1fr)_auto]'
          : [
              'sm:grid-cols-[minmax(0,1fr)_auto]',
              'max-sm:[&>[data-slot=toggle-group]]:w-full max-sm:[&>[data-slot=toggle-group]>*]:flex-1',
              'max-sm:[&>[data-slot=select-trigger]]:w-full',
            ],
        !first && 'mt-8',
      )}
    >
      <div className="min-w-0">
        <p className="m-0 text-[15px] text-foreground">{title}</p>
        <p className="mt-1 mb-0 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}
