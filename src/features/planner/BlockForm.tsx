import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input, Label, Select } from '../../components/ui/Field'
import { WEEKDAYS_LONG } from '../../lib/dates'
import { BLOCK_KINDS, toMinutes, type ScheduleBlock } from './store'

interface Props {
  initial: Omit<ScheduleBlock, 'id'> & { id?: string }
  onSubmit: (b: Omit<ScheduleBlock, 'id'>) => void
  onDelete?: () => void
}

export function BlockForm({ initial, onSubmit, onDelete }: Props) {
  const [v, setV] = useState(initial)
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((x) => ({ ...x, [k]: value }))
  const valid = v.title.trim() && toMinutes(v.end) > toMinutes(v.start)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const { id: _ignored, ...rest } = v
    void _ignored
    onSubmit({ ...rest, title: v.title.trim(), place: v.place?.trim() || undefined })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Label label="What">
        <Input autoFocus value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Oral Histology lecture" />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label label="Type">
          <Select value={v.kind} onChange={(e) => set('kind', e.target.value as ScheduleBlock['kind'])}>
            {BLOCK_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </Select>
        </Label>
        <Label label="Day">
          <Select value={v.day} onChange={(e) => set('day', Number(e.target.value))}>
            {WEEKDAYS_LONG.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </Select>
        </Label>
        <Label label="From">
          <Input type="time" value={v.start} onChange={(e) => set('start', e.target.value)} />
        </Label>
        <Label label="To">
          <Input type="time" value={v.end} onChange={(e) => set('end', e.target.value)} />
        </Label>
      </div>
      <Label label="Where (optional)">
        <Input value={v.place ?? ''} onChange={(e) => set('place', e.target.value)} placeholder="Room, lab, gym…" />
      </Label>
      {!valid && v.title.trim() && <p className="text-xs text-brand-700">End time must be after start time.</p>}
      <div className="flex gap-2">
        {onDelete && (
          <Button type="button" variant="danger" icon={<Trash2 size={15} />} onClick={onDelete}>
            Delete
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={!valid}>
          Save
        </Button>
      </div>
    </form>
  )
}
