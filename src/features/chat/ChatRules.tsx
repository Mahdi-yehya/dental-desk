import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { BookOpenCheck, ShieldCheck } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { chatCode } from '../../data/chat'
import { usePersistentState } from '../../hooks/usePersistentState'
import { ease } from './parts'

/** The rules, as a numbered list. Used in the first-visit sheet, the "Chat rules" link and the privacy page. */
export function RulesList() {
  return (
    <ol className="space-y-3">
      {chatCode.rules.map((r, i) => (
        <motion.li key={r.title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.05, duration: 0.3, ease }} className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700 tabular-nums">{i + 1}</span>
          <p className="text-sm leading-relaxed">
            <span className="font-semibold">{r.title}.</span> <span className="text-muted">{r.text}</span>
          </p>
        </motion.li>
      ))}
    </ol>
  )
}

/** Asks once (per version of the rules, synced with the account) before Chat can be used. */
export function useRulesAccepted() {
  const [accepted, setAccepted] = usePersistentState<number>('chatRulesAccepted', 0)
  return { accepted: accepted >= chatCode.version, accept: () => setAccepted(chatCode.version) }
}

export function RulesGate() {
  const { accepted, accept } = useRulesAccepted()
  const navigate = useNavigate()
  // closing without agreeing leaves Chat
  return (
    <Modal open={!accepted} onClose={() => navigate('/today')} title={chatCode.title}>
      <div className="space-y-5">
        <p className="flex items-center gap-2 text-sm text-muted">
          <ShieldCheck size={16} className="shrink-0 text-brand-600" /> {chatCode.intro}
        </p>
        <RulesList />
        <p className="text-xs text-muted">{chatCode.outro}</p>
        <Button className="w-full" onClick={accept}>
          {chatCode.agree}
        </Button>
      </div>
    </Modal>
  )
}

/** "Chat rules" link that opens the rules again. */
export function RulesLink() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className="group inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <BookOpenCheck size={15} className="transition-transform group-hover:-rotate-6" /> {chatCode.link}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={chatCode.title}>
        <div className="space-y-5">
          <RulesList />
          <p className="text-xs text-muted">{chatCode.outro}</p>
        </div>
      </Modal>
    </>
  )
}
