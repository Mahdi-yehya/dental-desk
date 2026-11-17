import { motion } from 'motion/react'
import { Users } from 'lucide-react'
import { invite } from '../../data/site'
import { useMyReferrals } from '../../lib/referral'

/** "You brought 3 classmates: Nour, Jana, Ali", so inviting feels like it counts. */
export function ReferralCount() {
  const mine = useMyReferrals()
  if (!mine) return null
  return (
    <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-center gap-2 text-sm">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <Users size={14} />
      </span>
      <span className={mine.count ? 'font-semibold' : 'text-muted'}>{mine.count ? invite.brought(mine.count, mine.names) : invite.broughtNone}</span>
    </motion.p>
  )
}
