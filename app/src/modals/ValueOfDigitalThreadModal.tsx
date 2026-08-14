/**
 * "The Value of Digital Thread" — the conceptual framing behind the demo:
 * a definition of the digital thread, then the business use it unlocks.
 * Copy is the customer-provided definition, verbatim.
 */
import { Modal } from './Modal'
import { Icon } from '../shell/Icon'

const USES: { title: string; body: string; icon: string }[] = [
  {
    title: 'Improve traceability',
    icon: 'git-branch',
    body: 'Trace any product or component back to its original design intent, material sources, and manufacturing steps.',
  },
  {
    title: 'Accelerate root-cause analysis',
    icon: 'target',
    body: 'When a field failure occurs, follow the thread backward to identify the contributing design, process, or material decision.',
  },
  {
    title: 'Enable closed-loop feedback',
    icon: 'activity',
    body: 'Feed operational and service data back to engineering teams so future designs benefit from real-world performance insights.',
  },
  {
    title: 'Support regulatory compliance',
    icon: 'shield',
    body: 'Produce auditable records that span the full product lifecycle (e.g., AS9100, IATF 16949, FDA 21 CFR Part 11).',
  },
  {
    title: 'Power digital twins',
    icon: 'layers',
    body: 'The digital thread supplies the real-time and historical data that digital twin models consume for simulation and prediction.',
  },
]

export function ValueOfDigitalThreadModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="The Value of Digital Thread"
      tagline="why the thread is the asset"
      onClose={onClose}
      footer={<em>The digital thread is the product&rsquo;s memory — and the plant&rsquo;s.</em>}
    >
      {/* Definition */}
      <div className="rounded-card border border-accent-border bg-accent-tint p-5">
        <div className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
          <Icon name="git-branch" size={16} />
          Definition
        </div>
        <p className="text-[15px] leading-relaxed text-ink">
          A <strong>Digital Thread</strong> is a connected, holistic view of an asset&rsquo;s data
          throughout its lifecycle. It links the data generated during every phase — design,
          engineering, manufacturing, quality assurance, operations, and end-of-life — into a single,
          traceable narrative.
        </p>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-ink-muted">
          Unlike a static data warehouse, the digital thread captures the <em>relationships</em>{' '}
          between data points across systems (CAD, PLM, ERP, MES, IoT platforms), enabling
          bidirectional traceability from requirements to final product performance.
        </p>
      </div>

      {/* Business use */}
      <div className="mt-4">
        <h3 className="text-[14px] font-semibold text-ink">Business use</h3>
        <p className="mb-2.5 mt-0.5 text-[12.5px] text-ink-muted">
          Organizations leverage the digital thread to:
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {USES.map((u) => (
            <div key={u.title} className="rounded-card border border-line bg-surface-sunken p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-tint text-accent">
                  <Icon name={u.icon} size={15} />
                </span>
                <h4 className="text-[14px] font-semibold text-ink">{u.title}</h4>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">{u.body}</p>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}
