import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input, Label, Select } from '../../components/ui/Field'
import { useSubjects } from '../settings/store'

interface Props {
  initial?: { name: string; subject?: string }
  submitLabel: string
  onSubmit: (v: { name: string; subject?: string }) => void
}

export function DeckForm({ initial, submitLabel, onSubmit }: Props) {
  const [subjects] = useSubjects()
  const [name, setName] = useState(initial?.name ?? '')
  const [subject, setSubject] = useState(initial?.subject ?? '')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit({ name: name.trim(), subject: subject || undefined })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Label label="Deck name">
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Enamel histology" />
      </Label>
      <Label label="Subject">
        <Select value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">No subject</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </Label>
      <Button type="submit" className="w-full" disabled={!name.trim()}>
        {submitLabel}
      </Button>
    </form>
  )
}
