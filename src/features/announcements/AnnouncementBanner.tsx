import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { usePersistentState } from '../../hooks/usePersistentState'
import { useSync } from '../../lib/sync'
import { listAnnouncements, type Announcement } from '../admin/api'
import { AnnouncementCard } from '../admin/AnnouncementsTab'

/** The admin's announcements at the top of Today. Dismissing one hides it on every device. */
export function AnnouncementBanner() {
  const { userId } = useSync()
  const [list, setList] = useState<Announcement[]>([])
  const [dismissed, setDismissed] = usePersistentState<string[]>('announcementsDismissed', [])
  useEffect(() => {
    if (!userId) return
    listAnnouncements()
      .then((all) => setList(all.filter((a) => !a.ends_at || Date.parse(a.ends_at) > Date.now())))
      .catch(() => {})
  }, [userId])

  const shown = list.filter((a) => !dismissed.includes(a.id)).slice(0, 2)
  return (
    <AnimatePresence initial={false}>
      {shown.map((a) => (
        <motion.div
          key={a.id}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mb-4 overflow-hidden"
        >
          {/* only ids still showing are kept, so the list never grows */}
          <AnnouncementCard body={a.body} onDismiss={() => setDismissed((d) => [...d.filter((id) => list.some((x) => x.id === id)), a.id])} />
        </motion.div>
      ))}
    </AnimatePresence>
  )
}
