import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bug, Check, Lightbulb, MessageSquare, RotateCcw, Trash2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Tabs } from '../../components/ui/Tabs'
import { feedbackKinds, feedbackText } from '../../data/feedback'
import { showToast } from '../../lib/toast'
import { timeAgo } from '../chat/logic'
import { Confirm } from '../chat/parts'
import { adminFeedback, deleteFeedback, markFeedback, type AdminFeedback } from '../feedback/api'
import { refreshReports } from './useReports'

type Filter = 'new' | 'done' | 'all'
const icon = { idea: Lightbulb, bug: Bug, other: MessageSquare }

/** Everything students sent: newest first, with who sent it. Mark done when it's handled. */
export function FeedbackTab() {
  const [filter, setFilter] = useState<Filter>('new')
  const [items, setItems] = useState<AdminFeedback[]>()
  const [deleting, setDeleting] = useState<AdminFeedback>()
  useEffect(() => {
    setItems(undefined)
    adminFeedback(filter === 'all' ? undefined : filter)
      .then(setItems)
      .catch(() => setItems([]))
  }, [filter])

  const mark = async (f: AdminFeedback, status: 'new' | 'done') => {
    try {
      await markFeedback(f.id, status)
      setItems((all) => (filter === 'all' ? all?.map((x) => (x.id === f.id ? { ...x, status } : x)) : all?.filter((x) => x.id !== f.id)))
      refreshReports()
    } catch {
      showToast('Couldn’t update. Try again.')
    }
  }
  const remove = async (f: AdminFeedback) => {
    try {
      await deleteFeedback(f.id)
      setItems((all) => all?.filter((x) => x.id !== f.id))
      refreshReports()
    } catch {
      showToast('Couldn’t delete. Try again.')
    }
  }

  const t = feedbackText.admin
  return (
    <div className="mx-auto max-w-3xl">
      <Tabs<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'new', label: t.filters.new },
          { value: 'done', label: t.filters.done },
          { value: 'all', label: t.filters.all },
        ]}
        className="mb-5"
      />
      {!items ? (
        <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-brand-50" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={<Check size={22} />} title={filter === 'new' ? 'All caught up' : t.empty} />
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {items.map((f) => {
              const Icon = icon[f.kind]
              return (
                <motion.li key={f.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <Icon size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted">
                        <span className="font-semibold text-ink">{feedbackKinds.find((k) => k.value === f.kind)?.label}</span> · {f.name ?? 'No name'} · {f.email} · {timeAgo(f.created_at)}
                        {f.device && ` · ${f.device}`}
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{f.body}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-1">
                    <a href={`mailto:${f.email}?subject=${encodeURIComponent('Your feedback on Dental Desk')}`} className="mr-auto text-sm font-semibold text-brand-700 hover:text-ink">
                      Reply by email
                    </a>
                    {f.status === 'new' ? (
                      <Button size="sm" icon={<Check size={14} />} onClick={() => mark(f, 'done')}>
                        {t.markDone}
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" icon={<RotateCcw size={14} />} onClick={() => mark(f, 'new')}>
                        {t.markNew}
                      </Button>
                    )}
                    <IconButton label="Delete" onClick={() => setDeleting(f)} className="size-8">
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
      <Confirm open={!!deleting} onClose={() => setDeleting(undefined)} onYes={() => deleting && remove(deleting)} title="Delete this feedback?" text="It’s gone for good, also from the student’s list." yes="Delete" />
    </div>
  )
}
