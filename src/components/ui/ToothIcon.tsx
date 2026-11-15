export const TOOTH_PATH =
  'M20 30C20 12 38 8 50 16C62 8 80 12 80 30C80 48 74 58 72 72C70 90 66 108 60 108C54 108 54 86 50 80C46 86 46 108 40 108C34 108 30 90 28 72C26 58 20 48 20 30Z'

export function ToothIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 120" className={className} aria-hidden="true">
      <path d={TOOTH_PATH} fill="none" stroke="currentColor" strokeWidth={9} strokeLinejoin="round" />
    </svg>
  )
}
