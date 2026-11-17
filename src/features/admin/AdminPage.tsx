import { Navigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ShieldCheck } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState } from '../../components/ui/EmptyState'
import { Tabs } from '../../components/ui/Tabs'
import { adminText } from '../../data/admin'
import { useSync } from '../../lib/sync'
import { useAdmin } from '../chat/admin'
import { ChatGate } from '../chat/ChatGate'
import { OverviewTab } from './OverviewTab'
import { StudentsTab } from './StudentsTab'
import { ModerationTab } from './ModerationTab'
import { AnnouncementsTab } from './AnnouncementsTab'
import { FeedbackTab } from './FeedbackTab'
import { QuizzesTab } from './QuizzesTab'

type Tab = 'overview' | 'students' | 'quizzes' | 'moderation' | 'feedback' | 'announcements'
const tabs: Tab[] = ['overview', 'students', 'quizzes', 'moderation', 'feedback', 'announcements']
const isTab = (v: string | null): v is Tab => tabs.includes(v as Tab)

/** The admin's page: numbers, students (with Chat mutes), moderation, feedback, and announcements. Only the admin account can open it. */
export function AdminPage() {
  const { userId } = useSync()
  const { admin, checked } = useAdmin()
  const [params, setParams] = useSearchParams()
  const tab: Tab = isTab(params.get('tab')) ? (params.get('tab') as Tab) : 'overview'
  if (!userId) return <Navigate to="/today" replace />
  if (!checked) return null
  if (!admin) return <EmptyState icon={<ShieldCheck size={22} />} title="Only for the admin" />

  return (
    <>
      <PageHeader eyebrow={adminText.eyebrow} title={adminText.title} />
      <div className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <Tabs<Tab>
          value={tab}
          onChange={(t) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })}
          options={tabs.map((t) => ({ value: t, label: adminText.tabs[t] }))}
          className="[&>button]:whitespace-nowrap"
        />
      </div>
      <ChatGate>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
            {tab === 'overview' && <OverviewTab onOpen={(t) => setParams({ tab: t }, { replace: true })} />}
            {tab === 'students' && <StudentsTab />}
            {tab === 'quizzes' && <QuizzesTab />}
            {tab === 'moderation' && <ModerationTab />}
            {tab === 'feedback' && <FeedbackTab />}
            {tab === 'announcements' && <AnnouncementsTab />}
          </motion.div>
        </AnimatePresence>
      </ChatGate>
    </>
  )
}
