/**
 * Network (Bottava) — where replacement motors for the VX-40 recall can come
 * from, on one global map. Ocean freight from Penang avoids the Red Sea /
 * Hormuz corridors and goes around the Cape of Good Hope (+7–15 days); the
 * Campinas, Brazil service center can fly certified motors in 2 days.
 * After approval the Brazil air lane and the Chicago overnight swap light up.
 * MOCK data: medtech/data.ts BTV_POINTS / BTV_LANES.
 */
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, ZoomControl } from 'react-leaflet'
import type { LatLngBoundsExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Icon } from '../shell/Icon'
import { cx } from '../ui'
import { BTV_LANES, BTV_POINTS, type GeoPoint } from '../medtech/data'
import { useStore } from '../medtech/store'
import { MockBadge } from '../medtech/ui'

const C = { coral: '#eb4a33', amber: '#f0b652', green: '#4cc38a', blue: '#7aaae6', oat: '#f7f5f0', dim: '#98a8b0' }
const BOUNDS: LatLngBoundsExpression = [
  [-40, -125],
  [50, 105],
]

const LANE = {
  avoided: { color: C.coral, dash: '4 7', weight: 2.4, cls: undefined, label: 'Avoided' },
  delayed: { color: C.amber, dash: '8 6', weight: 2.8, cls: undefined, label: 'Delayed' },
  clear: { color: C.green, dash: undefined, weight: 3.4, cls: 'route-flow', label: 'Agent plan' },
}

function pointColor(p: GeoPoint, approved: boolean) {
  if (p.kind === 'chokepoint') return C.coral
  if (p.kind === 'robot') return approved ? C.green : C.coral
  if (p.kind === 'service') return C.green
  return C.amber
}

/** The Bottava service network map. `embedded` = shown inside the Overview's Distribution stage. */
export function BottovaNetwork({ embedded = false }: { embedded?: boolean }) {
  const { approved, go } = useStore()
  const lanes = BTV_LANES.filter((l) => !l.afterApproval || approved)

  return (
    <div className="space-y-5">
      {!embedded && (
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Supply · Move — Bottava service network</span>
          <h1 className="mt-3 text-[34px] font-semibold leading-tight tracking-tight text-ink">
            {approved ? 'Motor flown in from Brazil.' : 'The new motor is on a ship going around Africa.'}
          </h1>
          <p className="mt-1 max-w-3xl text-[14.5px] text-ink-muted">
            Robot 17 needs a new VX-40 motor, and new motors ship from Penang. Carriers are avoiding the Red Sea and Strait of Hormuz and
            rerouting around the Cape of Good Hope — <span className="text-ink">+7 to 15 days</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MockBadge />
          {!approved && (
            <button
              type="button"
              onClick={() => go('agent')}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-white hover:opacity-90"
            >
              Review in Agent <Icon name="arrow" size={13} />
            </button>
          )}
        </div>
      </div>
      )}

      <div className="relative isolate overflow-hidden rounded-card border border-line">
        <MapContainer
          bounds={BOUNDS}
          boundsOptions={{ paddingTopLeft: [10, 20], paddingBottomRight: [350, 10] }}
          zoomSnap={0.25}
          zoomControl={false}
          scrollWheelZoom={false}
          worldCopyJump={false}
          style={{ height: embedded ? 440 : 560, width: '100%', background: '#1a2830' }}
        >
          <TileLayer
            attribution="Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            maxZoom={16}
          />
          <ZoomControl position="bottomleft" />

          {lanes.map((l) => {
            const st = LANE[l.status]
            return (
              <Polyline key={l.id} positions={l.points} pathOptions={{ color: st.color, weight: st.weight, dashArray: st.dash, opacity: 0.9, className: st.cls }}>
                <Tooltip sticky className="map-tip">
                  <b>{l.label}</b>
                  <br />
                  {l.days}
                </Tooltip>
              </Polyline>
            )
          })}

          {BTV_POINTS.map((p) => {
            const color = pointColor(p, approved)
            const label = true
            return (
              <CircleMarker
                key={p.id}
                center={[p.lat, p.lng]}
                radius={p.kind === 'chokepoint' ? 7 : p.kind === 'robot' ? 5.5 : 7}
                pathOptions={{
                  color: p.kind === 'chokepoint' ? C.coral : '#1a2830',
                  weight: 2,
                  fillColor: color,
                  fillOpacity: p.kind === 'chokepoint' ? 0.25 : 0.95,
                  className: p.id === 'R17' && !approved ? 'marker-pulse' : undefined,
                }}
              >
                <Tooltip permanent={label} direction="top" offset={[0, -8]} className={label ? 'map-label' : 'map-tip'}>
                  {label ? (
                    <span style={{ color: p.kind === 'chokepoint' ? C.coral : undefined }}>
                      {p.kind === 'chokepoint' ? '⚠ ' : ''}
                      {p.name.split(' · ')[0]}
                    </span>
                  ) : (
                    <span>
                      <b>{p.name}</b>
                      {p.note && (
                        <>
                          <br />
                          {p.note}
                        </>
                      )}
                    </span>
                  )}
                </Tooltip>
              </CircleMarker>
            )
          })}
        </MapContainer>

        {/* overlay: replacement-motor options */}
        <div data-tour="shortfall" className="absolute right-3 top-3 z-[500] w-[320px] rounded-card border border-line bg-surface/95 p-4 shadow-xl backdrop-blur">
          <div className="font-mono text-[11.5px] tracking-wide text-accent">
            {approved ? 'Resolved by the Supply Chain Agent' : 'Replacement motors · VX-40'}
          </div>
          <div className="mt-2 space-y-2.5">
            {[
              { name: 'Penang, Malaysia · by sea', days: 36, tone: 'bad' as const, note: 'around the Cape of Good Hope' },
              { name: 'Campinas, Brazil · by air', days: 2, tone: 'good' as const, note: '6 certified motors' },
            ].map((r) => (
              <div key={r.name}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13px] font-medium text-ink">{r.name}</span>
                  <span className={cx('font-mono text-[12px]', r.tone === 'bad' ? 'text-accent' : 'text-good')}>
                    {`${r.days} days`}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                  <span className={cx('block h-full', r.tone === 'bad' ? 'bg-accent' : 'bg-good')} style={{ width: `${Math.max(3, (r.days / 36) * 100)}%` }} />
                </div>
                <div className="mt-0.5 text-[10.5px] text-ink-muted">{r.note}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-ink-muted">
            {approved ? (
              <>
                Motor flown from Brazil — <span className="text-good">Robot 17 fixed in 2 days</span>, before its first surgery.
              </>
            ) : (
              <>
                Robot 17 · Lakeshore, Chicago — <span className="text-accent">38 surgeries booked</span>, the first in 3 days.
              </>
            )}
          </div>
        </div>

        {/* legend */}
        <div className="absolute bottom-3 right-3 z-[500] flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-line bg-surface/90 px-3 py-2 text-[11px] text-ink-muted backdrop-blur">
          {(['avoided', 'delayed', 'clear'] as const).map((k) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className={cx('w-4 border-t-2', LANE[k].dash && 'border-dashed')} style={{ borderColor: LANE[k].color }} /> {LANE[k].label}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-accent bg-accent/25" /> Chokepoint
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: C.green }} /> Service center
          </span>
        </div>
      </div>

      {!embedded && (
      <section className="rounded-card border border-line bg-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[17px] font-semibold text-ink">Replacement lanes</h2>
          <span className="font-mono text-[12px] text-ink-muted">bldemos.medtech_digital_thread.service_inventory · freight_lanes_external</span>
        </div>
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-ink-muted">
              <th className="py-2 pr-3 font-medium">Lane</th>
              <th className="py-2 pr-3 font-medium">Transit</th>
              <th className="py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {BTV_LANES.map((l) => (
              <tr key={l.id} className={cx('border-b border-line last:border-0', l.status === 'clear' && approved && 'bg-good-tint/40')}>
                <td className="py-2 pr-3 text-ink">{l.label}</td>
                <td className="py-2 pr-3 font-mono text-[12px]">{l.days}</td>
                <td className="py-2">
                  <span
                    className="whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                    style={{ color: LANE[l.status].color, borderColor: `${LANE[l.status].color}66` }}
                  >
                    {l.afterApproval ? (approved ? 'In motion' : 'Agent proposes') : LANE[l.status].label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      )}
    </div>
  )
}
