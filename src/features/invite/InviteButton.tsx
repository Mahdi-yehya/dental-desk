import { useState, type ComponentProps } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, UserPlus } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { invite } from '../../data/site'
import { shareInvite } from './share'

type Props = Omit<ComponentProps<typeof Button>, 'onClick' | 'icon'> & {
  /** invite to one course's chat instead of the app */
  courseCode?: string
  label?: string
}

/** "Invite your class": one tap to the share sheet, or a copied link on a computer. */
export function InviteButton({ courseCode, label = invite.button, ...rest }: Props) {
  const [done, setDone] = useState(false)
  return (
    <Button
      {...rest}
      onClick={async () => {
        const r = await shareInvite(courseCode)
        if (r === 'shared' || r === 'copied') {
          setDone(true)
          setTimeout(() => setDone(false), 1800)
        }
      }}
      icon={
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={done ? 'done' : 'add'}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="inline-flex"
          >
            {done ? <Check size={16} /> : <UserPlus size={16} />}
          </motion.span>
        </AnimatePresence>
      }
    >
      {label}
    </Button>
  )
}
