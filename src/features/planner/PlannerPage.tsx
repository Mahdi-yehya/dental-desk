import { useState } from 'react'
import { motion } from 'motion/react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Tabs } from '../../components/ui/Tabs'
import { WeekSchedule } from './WeekSchedule'
import { TodoList } from './TodoList'

type Tab = 'week' | 'todos'

export function PlannerPage() {
  const [tab, setTab] = useState<Tab>('week')
  return (
    <>
      <PageHeader
        eyebrow="Planner"
        title="Your week"
        action={
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'week', label: 'Schedule' },
              { value: 'todos', label: 'To-dos' },
            ]}
          />
        }
      />
      <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {tab === 'week' && <WeekSchedule />}
        {tab === 'todos' && <TodoList />}
      </motion.div>
    </>
  )
}
