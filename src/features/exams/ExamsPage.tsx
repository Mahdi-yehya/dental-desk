import { PageHeader } from '../../components/ui/PageHeader'
import { ExamList } from './ExamList'
import { FocusTimer } from './FocusTimer'
import { StudyHoursChart } from './StudyHoursChart'

export function ExamsPage() {
  return (
    <>
      <PageHeader eyebrow="Exams & focus" title="Count down, then focus" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ExamList />
        <div className="space-y-6 lg:sticky lg:top-8">
          <FocusTimer />
          <StudyHoursChart />
        </div>
      </div>
    </>
  )
}
