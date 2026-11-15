import { cn } from '../../components/ui/cn'
import type { GradeBand } from '../../data/gradeScale'

export function GradeChip({ band }: { band?: GradeBand }) {
  if (!band) return <span className="w-20 shrink-0 text-right text-xs text-muted">—</span>
  return (
    <span className="flex w-20 shrink-0 items-center justify-end gap-1.5">
      {band.mustRepeat && <span className="rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-bold text-paper">Repeat</span>}
      <span
        className={cn(
          'min-w-9 rounded-lg px-2 py-1 text-center text-xs font-bold',
          band.points >= 3.67 ? 'bg-brand-500 text-on-brand' : band.points >= 2.67 ? 'bg-brand-100 text-brand-700' : 'border border-line bg-paper text-ink',
        )}
      >
        {band.letter}
      </span>
    </span>
  )
}
