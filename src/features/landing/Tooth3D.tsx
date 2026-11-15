import { TOOTH_PATH } from '../../components/ui/ToothIcon'
import { cn } from '../../components/ui/cn'

const LAYERS = 14
const GAP = 3 // px between layers → about 40px of depth

/**
 * A real 3D tooth: the outline stacked in depth, so it has thickness when it turns.
 * Front and back faces are enamel-white, the sides rose.
 */
export function Tooth3D({ className }: { className?: string }) {
  return (
    <div className={cn('relative preserve-3d', className)} style={{ aspectRatio: '100 / 120' }} aria-hidden="true">
      {Array.from({ length: LAYERS }, (_, i) => {
        const z = ((LAYERS - 1) / 2) * GAP - i * GAP
        const face = i === 0 || i === LAYERS - 1
        return (
          <svg key={i} viewBox="0 0 100 120" className="absolute inset-0 size-full overflow-visible" style={{ transform: `translateZ(${z}px)` }}>
            <path
              d={TOOTH_PATH}
              fill={face ? 'var(--color-surface)' : 'var(--color-brand-300)'}
              stroke={face ? 'var(--color-brand-500)' : 'var(--color-brand-400)'}
              strokeWidth={face ? 2 : 1}
              strokeLinejoin="round"
            />
            {i === 0 && (
              <>
                {/* enamel shine on the front */}
                <path d="M30 27C31 19 38 15 45 19" fill="none" stroke="var(--color-brand-200)" strokeWidth={3.5} strokeLinecap="round" />
                <path d="M57 19C63 15 70 18 71 25" fill="none" stroke="var(--color-brand-100)" strokeWidth={2.5} strokeLinecap="round" />
              </>
            )}
          </svg>
        )
      })}
    </div>
  )
}
