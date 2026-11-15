import { useState } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../components/ui/cn'
import { bandForLetter, bestPossible, formatMark, formatPercent, isWeighted, marksNeeded, markTotals, NEED_TARGETS, remainingWeight, type Course } from '../../lib/gpa'
import { gradeScale } from '../../data/gradeScale'

/** "What do I need on the final?" right inside a course. Same math as the assistant. */
export function NeedCalculator({ course }: { course: Course }) {
  const { max } = markTotals(course)
  const weighted = isWeighted(course)
  const [finalMax, setFinalMax] = useState(() => (weighted ? '100' : max < 100 ? formatMark(100 - max) : ''))
  const [finalWeight, setFinalWeight] = useState(() => formatMark(remainingWeight(course)))
  const fm = Number(finalMax)
  const fw = Number(finalWeight)
  const valid = finalMax.trim() !== '' && fm > 0 && (!weighted || fw > 0)

  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
      <div className="mt-3 rounded-xl border border-line bg-surface p-3">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">The final is out of</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={finalMax}
            onChange={(e) => setFinalMax(e.target.value)}
            className="h-9 w-20 rounded-lg border border-line bg-paper px-2 text-base tabular-nums lg:text-sm focus:border-brand-400 focus:outline-none"
            aria-label="Final out of"
          />
          {!weighted && max < 100 && <span className="text-xs text-muted">(if the course is out of 100)</span>}
          {weighted && (
            <>
              <span className="font-semibold">worth</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step="any"
                value={finalWeight}
                onChange={(e) => setFinalWeight(e.target.value)}
                className="h-9 w-16 rounded-lg border border-line bg-paper px-2 text-base tabular-nums lg:text-sm focus:border-brand-400 focus:outline-none"
                aria-label="Final worth (% of the grade)"
              />
              <span className="font-semibold">% of the grade</span>
            </>
          )}
        </label>

        {valid && (
          <>
            <ul className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {NEED_TARGETS.map((l, i) => {
                const band = bandForLetter(l)!
                const need = marksNeeded(course, fm, band, weighted ? fw : undefined)
                return (
                  <motion.li
                    key={l}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className={cn(
                      'rounded-lg px-2.5 py-2 text-center',
                      need === 'unreachable' ? 'bg-paper text-muted' : need === 'safe' ? 'bg-brand-100 text-brand-800' : 'bg-brand-50 text-ink',
                    )}
                  >
                    <p className="text-[11px] font-bold">{l === 'D' ? 'Pass' : l}</p>
                    <p className="text-sm font-semibold tabular-nums">
                      {need === 'safe' ? 'safe' : need === 'unreachable' ? 'out of reach' : `${formatMark(need)} / ${formatMark(fm)}`}
                    </p>
                  </motion.li>
                )
              })}
            </ul>
            <p className="mt-2 text-xs text-muted">
              Full marks on the final gives {formatPercent(bestPossible(course, fm, weighted ? fw : undefined))}% (
              {gradeScale.find((b) => bestPossible(course, fm, weighted ? fw : undefined) >= b.min)!.letter}).
            </p>
          </>
        )}
      </div>
    </motion.div>
  )
}
