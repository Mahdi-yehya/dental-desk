import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { adminText } from '../../data/admin'

export interface Column {
  /** "yyyy-MM-dd" */
  day: string
  value: number
  /** extra lines in the tooltip, e.g. the parts of a total */
  parts?: { label: string; value: number }[]
}

const H = 168
const PAD = { top: 12, right: 8, bottom: 24, left: 32 }

const dayLabel = (day: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', opts)

/** A clean top for the axis: 0–4 → 4, 7 → 8, 23 → 25, 140 → 150 */
function niceMax(v: number) {
  if (v <= 4) return 4
  const step = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * step >= v) return m * step
  return 10 * step
}

/**
 * One series of daily columns: one brand colour, thin columns with rounded tops on a single baseline,
 * hairline grid, a tooltip on hover or focus, and the numbers as a table underneath.
 */
export function ColumnChart({ data, unit }: { data: Column[]; unit: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [active, setActive] = useState<number>()
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const ticks = [0, max / 2, max]
  const innerW = width - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const band = innerW / Math.max(1, data.length)
  const barW = Math.max(3, Math.min(24, band * 0.62))
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH
  const x = (i: number) => PAD.left + band * i + band / 2
  const labelled = new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])
  const a = active !== undefined ? data[active] : undefined

  return (
    <div>
      <div ref={box} className="relative" onPointerLeave={() => setActive(undefined)}>
        <svg width={width} height={H} role="img" aria-label={`${unit} per day`} className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[10px] tabular-nums">
                {t}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const h = Math.max(0, y(0) - y(d.value))
            const r = Math.min(4, h, barW / 2)
            const left = x(i) - barW / 2
            const top = y(d.value)
            // rounded data end, square at the baseline
            const path = h <= 0 ? '' : `M${left},${y(0)} V${top + r} Q${left},${top} ${left + r},${top} H${left + barW - r} Q${left + barW},${top} ${left + barW},${top + r} V${y(0)} Z`
            return (
              <g key={d.day}>
                {path && (
                  <motion.path
                    d={path}
                    className={active === undefined || active === i ? 'fill-brand-500' : 'fill-brand-300'}
                    initial={{ opacity: 0, scaleY: 0 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    style={{ transformOrigin: `${x(i)}px ${y(0)}px` }}
                    transition={{ duration: 0.5, delay: Math.min(i, 30) * 0.012, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
                {/* the whole column slot is the hover and focus target, bigger than the bar */}
                <rect
                  x={PAD.left + band * i}
                  y={PAD.top}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${dayLabel(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.value} ${unit}`}
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(undefined)}
                  className="cursor-default outline-none focus-visible:fill-brand-50/60"
                />
                {labelled.has(i) && (
                  <text x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} className="fill-muted text-[10px]">
                    {dayLabel(d.day)}
                  </text>
                )}
              </g>
            )
          })}
          <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} className="stroke-brand-300" strokeWidth={1} />
        </svg>

        <AnimatePresence>
          {a && active !== undefined && (
            <motion.div
              key="tip"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="pointer-events-none absolute z-10 min-w-36 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lift"
              style={{
                left: Math.min(Math.max(x(active) - 72, 0), width - 150),
                top: Math.max(0, y(a.value) - (a.parts ? 92 : 52)),
              }}
            >
              <p className="text-muted">{dayLabel(a.day, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
              <p className="mt-0.5">
                <span className="text-base font-semibold">{a.value}</span> <span className="text-muted">{unit}</span>
              </p>
              {a.parts?.map((p) => (
                <p key={p.label} className="flex justify-between gap-4 text-muted">
                  <span>{p.label}</span>
                  <span className="font-semibold text-ink tabular-nums">{p.value}</span>
                </p>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <details className="group mt-2">
        <summary className="cursor-pointer text-xs font-semibold text-muted transition-colors hover:text-ink">{adminText.overview.table}</summary>
        <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-line">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface text-muted">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Day</th>
                {data[0]?.parts?.map((p) => (
                  <th key={p.label} className="px-3 py-2 text-right font-semibold">
                    {p.label}
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="px-3 py-1.5">{dayLabel(d.day, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                  {d.parts?.map((p) => (
                    <td key={p.label} className="px-3 py-1.5 text-right tabular-nums">
                      {p.value}
                    </td>
                  ))}
                  <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
