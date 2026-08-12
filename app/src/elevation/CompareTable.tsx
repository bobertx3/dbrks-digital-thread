/**
 * Compare to good lot — the failed lot beside a passing one, with only the
 * signals that materially changed highlighted. The point the agent makes out
 * loud: most of the thread is identical; a couple of signals moved.
 */
import type { Compare } from '../data/types'

export function CompareTable({
  compare,
  failedLot,
}: {
  compare: Compare
  failedLot: string
}) {
  const deltas = compare.rows.filter((r) => r.delta).length
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <span className="font-mono text-[11px] tracking-[0.14em] text-[#4fd1c5]">
          {failedLot} <span className="text-[#f2725e]">FAILED</span>
        </span>
        <span className="font-mono text-[11px] text-[#6f899e]">vs</span>
        <span className="font-mono text-[11px] tracking-[0.14em] text-[#4fd1c5]">
          {compare.good_lot} <span className="text-[#4fd1c5]">PASSED</span>
        </span>
      </div>

      <div className="overflow-hidden rounded-[8px] border border-[#1c2b3a]">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-[#1c2b3a] font-mono text-[10px] tracking-[0.1em] text-[#4a5f73]">
              <th className="px-3 py-2 font-normal">THREAD SIGNAL</th>
              <th className="px-3 py-2 text-right font-normal">SPEC</th>
              <th className="px-3 py-2 text-right font-normal">GOOD · {compare.good_lot}</th>
              <th className="px-3 py-2 text-right font-normal">FAILED · {failedLot}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#132030]">
            {compare.rows.map((r) => (
              <tr key={r.signal} className={r.delta ? 'bg-[#f2725e]/[0.06]' : ''}>
                <td className="px-3 py-2 text-[12.5px] text-[#9db0c2]">
                  {r.signal} <span className="font-mono text-[10.5px] text-[#4a5f73]">{r.unit}</span>
                </td>
                <td className="px-3 py-2 text-right font-mono text-[12px] text-[#6f899e]">{r.spec}</td>
                <td className="px-3 py-2 text-right font-mono text-[12.5px] text-[#4fd1c5]/80">{r.good}</td>
                <td
                  className={`px-3 py-2 text-right font-mono text-[12.5px] ${
                    r.delta ? 'font-semibold text-[#f2725e]' : 'text-[#9db0c2]'
                  }`}
                >
                  {r.bad}
                  {r.delta && ' ⚠'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[12.5px] leading-snug text-[#9db0c2]">
        <span className="text-[#dbe4ec]">Most of the thread is identical.</span> {deltas} signals
        materially changed — barb depth, spindle vibration, and the tensile result they drove.
      </p>
    </div>
  )
}
