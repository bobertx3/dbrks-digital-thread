import type { ReactNode } from 'react'
import { Icon } from '../shell/Icon'

/** Near-full-viewport explainer modal with the ORBIT header/footer pattern. */
export function Modal({
  title,
  tagline,
  path,
  onClose,
  children,
  footer,
  tour,
}: {
  title: string
  tagline?: string
  /** Italic arrow path summarizing the flow, shown under the header. */
  path?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** data-tour target for the guided talk track. */
  tour?: string
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-tour={tour}
        className="fade-up relative flex max-h-full w-full max-w-[1340px] flex-col overflow-hidden rounded-modal border border-line bg-surface shadow-2xl"
      >
        <header className="shrink-0 border-b border-line px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[22px] font-semibold leading-tight tracking-tight text-ink">
                {title}
                {tagline && (
                  <span className="ml-2.5 text-[14px] font-normal text-ink-muted">{tagline}</span>
                )}
              </h2>
              {path && <p className="mt-1.5 text-[13.5px] italic text-ink-muted">{path}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </header>

        <div className="thin-scroll flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="shrink-0 border-t border-line px-6 py-3 text-[12.5px] text-ink-muted">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
