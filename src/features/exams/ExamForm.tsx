import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input, Label, Select } from '../../components/ui/Field'
import { todayKey } from '../../lib/dates'
import { useSubjects } from '../settings/store'
import type { Exam } from './store'

export function ExamForm({ initial, onSubmit }: { initial?: Exam; onSubmit: (v: Omit<Exam, 'id'>) => void }) {
  const [subjects] = useSubjects()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [subject, setSubject] = useState(initial?.subject ?? subjects[0] ?? '')
  const [date, setDate] = useState(initial?.date ?? todayKey())
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !date) return
    onSubmit({ title: title.trim(), subject, date })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Label label="Exam">
        <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Midterm" />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Subject">
          <Select value={subject} onChange={(e) => setSubject(e.target.value)}>
            {subjects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Label>
        <Label label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Label>
      </div>
      <Button type="submit" className="w-full" disabled={!title.trim()}>
        {initial ? 'Save' : 'Add exam'}
      </Button>
    </form>
  )
}
