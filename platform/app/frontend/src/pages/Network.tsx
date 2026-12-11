/**
 * Network (Threadafix) — where Lot-891 was headed. The tropical storm sits over
 * the plant in Puerto Rico; Lot-891's planned shipments (plant → Memphis → 3
 * hospitals) show in coral until the lot is held; then the plant → Memphis leg shows a red ✕ (shipment cancelled)
 * and the legs past Memphis fade out, so the map says it never shipped.
 * Map pattern (Leaflet + keyless Esri dark-gray tiles) from the WeatherWise demo.
 * MOCK data: medtech/data.ts NET_NODES / NET_ROUTES / STORM.
 */
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, ZoomControl } from 'react-leaflet'
import L from 'leaflet'
import type { LatLngBoundsExpression, LatLngTuple } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Icon } from '../shell/Icon'
import { cx } from '../ui'
import { NET_NODES, NET_ROUTES, STORM, type NetNode } from '../medtech/data'
import { useStore } from '../medtech/store'
import { MockBadge } from '../medtech/ui'

const C = { coral: '#eb4a33', green: '#4cc38a', blue: '#7aaae6', oat: '#f7f5f0', dim: '#98a8b0' }
const BOUNDS: LatLngBoundsExpression = [
  [17.8, -123],
  [48.5, -65.5],
]
const byId = Object.fromEntries(NET_NODES.map((n) => [n.id, n]))
// the ✕ drawn on a cancelled shipment
const STOP = L.divIcon({ className: 'ship-stop', html: '<span>✕</span>', iconSize: [26, 26], iconAnchor: [13, 13] })

/** A gentle arc between two points (for legibility, not geodesy). */
function arc(a: NetNode, b: NetNode, bend = 0.14): LatLngTuple[] {
  const [x1, y1, x2, y2] = [a.lng, a.lat, b.lng, b.lat]
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend
  const my = (y1 + y2) / 2 + (x2 - x1) * bend
  return Array.from({ length: 33 }, (_, i) => {
    const t = i / 32
    return [(1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t ** 2 * y2, (1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t ** 2 * x2] as LatLngTuple
  })
}

/** The Threadafix distribution map. `embedded` = shown inside the Overview's Distribution stage. */
export function Network({ embedded = false }: { embedded?: boolean }) {
  const { approved, go } = useStore()
  const targets = NET_NODES.filter((n) => n.target)

  return (
    <div className="space-y-5">
      {!embedded && (
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Move · Use — where Lot-891 was headed</span>
          <h1 className="mt-3 text-[34px] font-semibold leading-tight tracking-tight text-ink">
            {approved ? 'Lot-891 never left the plant.' : 'Lot-891 ships tomorrow — to 3 hospitals.'}
          </h1>
          <p className="mt-1 max-w-3xl text-[14.5px] text-ink-muted">
            The storm that lowered the resin viscosity was over the plant in Puerto Rico. Without a hold, these 2,400 sutures reach
            14 surgeries next week.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MockBadge />
          {!approved && (
            <button type="button" onClick={() => go('agent')} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-white hover:opacity-90">
              Review in Agent <Icon name="arrow" size={13} />
            </button>
          )}
        </div>
      </div>
      )}

      <div className="relative isolate overflow-hidden rounded-card border border-line">
        <MapContainer bounds={BOUNDS} boundsOptions={{ paddingTopLeft: [10, 30], paddingBottomRight: [350, 10] }} zoomSnap={0.25} zoomControl={false} scrollWheelZoom={false} style={{ height: embedded ? 440 : 540, width: '100%', background: '#1a2830' }}>
          <TileLayer
            attribution="Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            maxZoom={16}
          />
          <ZoomControl position="bottomleft" />

          <Circle center={[STORM.lat, STORM.lng]} radius={STORM.radius} pathOptions={{ color: C.blue, weight: 1.5, dashArray: '4 6', fillColor: C.blue, fillOpacity: 0.13 }}>
            <Tooltip permanent direction="top" offset={[0, -60]} className="map-label storm">
              🌀 {STORM.label}
            </Tooltip>
          </Circle>

          {NET_ROUTES.map((r) => {
            const hot = r.lot891 && !approved
            const held = r.lot891 && approved
            // the leg out of the plant is the shipment the hold cancelled; the legs past Memphis never happen
            const stopped = held && byId[r.from].kind === 'plant'
            const path = arc(byId[r.from], byId[r.to])
            return (
              <Polyline
                key={r.id}
                positions={path}
                pathOptions={{
                  color: hot || stopped ? C.coral : C.dim,
                  weight: hot ? 3 : stopped ? 2.5 : 1.4,
                  dashArray: stopped ? '6 7' : held ? '2 9' : hot ? undefined : '2 6',
                  opacity: stopped ? 0.9 : held ? 0.25 : 0.9,
                  className: hot ? 'route-flow' : undefined,
                }}
              >
                <Tooltip sticky className="map-tip">
                  <b>{r.id}</b> · {held ? 'Cancelled — lot on hold' : r.eta}
                  <br />
                  {byId[r.from].name} → {byId[r.to].name}
                  <br />
                  {r.sku} · {r.units.toLocaleString()} units
                </Tooltip>
              </Polyline>
            )
          })}

          {approved &&
            NET_ROUTES.filter((r) => r.lot891 && byId[r.from].kind === 'plant').map((r) => (
              <Marker key={`${r.id}-stop`} position={arc(byId[r.from], byId[r.to])[21]} icon={STOP} interactive={false}>
                <Tooltip permanent direction="left" offset={[-14, 0]} className="map-label stopped">
                  Shipment cancelled · Lot-891
                </Tooltip>
              </Marker>
            ))}

          {NET_NODES.map((n) => {
            const color = n.kind === 'plant' ? (approved ? C.green : C.coral) : n.kind === 'dc' ? C.blue : n.target && !approved ? C.coral : C.green
            const label = n.kind === 'plant' || n.id === 'DC-MEM'
            return (
              <CircleMarker
                key={n.id}
                center={[n.lat, n.lng]}
                radius={n.kind === 'plant' ? 8 : n.kind === 'dc' ? 6.5 : 5.5}
                pathOptions={{ color: '#1a2830', weight: 2, fillColor: color, fillOpacity: 0.95, className: n.kind === 'plant' && !approved ? 'marker-pulse' : undefined }}
              >
                <Tooltip permanent={label} direction="top" offset={[0, -8]} className={label ? 'map-label' : 'map-tip'}>
                  {label ? (n.kind === 'plant' && approved ? `${n.name.split(' · ')[0]} · Lot-891 on hold` : n.name.split(' · ')[0]) : <b>{n.name}</b>}
                </Tooltip>
              </CircleMarker>
            )
          })}
        </MapContainer>

        <div data-tour="shortfall" className="absolute right-3 top-3 z-[500] w-[320px] rounded-card border border-line bg-surface/95 p-4 shadow-xl backdrop-blur">
          <div className={cx('font-mono text-[11.5px] tracking-wide', approved ? 'text-good' : 'text-accent')}>
            {approved ? 'Held by the Quality Agent' : 'Lot-891 · 2,400 sutures'}
          </div>
          <div className="mt-2 text-[15px] font-semibold text-ink">{approved ? 'On hold at Plant 03' : 'Ships to Memphis tomorrow'}</div>
          <div className="mt-3 space-y-1.5">
            {targets.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="flex items-center gap-1.5 text-ink">
                  <span className="h-2 w-2 rounded-full" style={{ background: approved ? C.green : C.coral }} />
                  {h.name.split(' · ')[0]}
                </span>
                <span className={cx('text-[11.5px]', approved ? 'text-good' : 'text-ink-muted')}>{approved ? 'safe' : h.note}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-ink-muted">
            {approved ? 'Other good lots cover these hospitals — no one has to pull a suture.' : '14 surgeries next week would use Lot-891.'}
          </div>
        </div>
      </div>
    </div>
  )
}
