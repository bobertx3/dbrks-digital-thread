import { Icon } from './Icon'
import { NAV, type PageId } from './nav'
import { cx } from '../ui'

export function Sidebar({
  page,
  onNavigate,
}: {
  page: PageId
  onNavigate: (p: PageId) => void
}) {
  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-line bg-surface">
      {/* Logo block */}
      <div className="flex items-start gap-3 px-5 py-5">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-accent-border bg-accent-tint text-accent">
          <Icon name="activity" size={19} />
        </div>
        <div className="min-w-0">
          <div className="text-[17px] font-semibold leading-tight tracking-tight text-ink">
            Threadafix <span className="text-accent">Agent</span>
          </div>
          <div className="mt-0.5 text-[11px] leading-snug text-ink-muted">
            One Digital Thread
            <br />
            Manufacturing Root Cause
          </div>
        </div>
      </div>

      <nav className="thin-scroll flex-1 overflow-y-auto pb-6">
        {NAV.map((group) => (
          <div key={group.label} className="mt-4 first:mt-1">
            <div className="lbl px-5 pb-1.5">{group.label}</div>
            {group.items.map((item) => {
              const active = item.id === page
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={cx(
                    'relative flex w-full items-center gap-3 py-2 pl-5 pr-4 text-left text-[15px] transition-colors',
                    active
                      ? 'bg-accent-tint font-medium text-accent'
                      : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-0 h-full w-[3px] bg-accent" />
                  )}
                  <Icon name={item.icon} size={19} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {item.stub && (
                    <span
                      className="ml-auto shrink-0 text-[10px] uppercase tracking-wide text-ink-muted opacity-60"
                      title="Depth page — outlined for the follow-up conversation"
                    >
                      soon
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </nav>
    </aside>
  )
}
