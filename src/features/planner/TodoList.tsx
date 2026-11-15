import { useState, type FormEvent } from 'react'
import { AnimatePresence } from 'motion/react'
import { ListTodo, Plus } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { EmptyState } from '../../components/ui/EmptyState'
import { todayKey } from '../../lib/dates'
import { uid } from '../../lib/id'
import { useTodos } from './store'
import { TodoItem } from './TodoItem'
import { undoable } from '../../lib/toast'

type Filter = 'open' | 'today' | 'done'

export function TodoList() {
  const [todos, setTodos] = useTodos()
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const [filter, setFilter] = useState<Filter>('open')
  const today = todayKey()

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setTodos((t) => [{ id: uid(), text: text.trim(), due: due || undefined, done: false, createdAt: Date.now() }, ...t])
    setText('')
    setDue('')
  }

  const shown = todos
    .filter((t) => (filter === 'done' ? t.done : !t.done && (filter === 'open' || (t.due && t.due <= today))))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || b.createdAt - a.createdAt)

  return (
    <Card className="mx-auto max-w-2xl">
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a to-do…" className="min-w-0 flex-1 basis-60" />
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-40" aria-label="Due date" />
        <Button type="submit" icon={<Plus size={16} />} disabled={!text.trim()}>
          Add
        </Button>
      </form>
      <div className="mt-5 flex items-center justify-between">
        <Tabs value={filter} onChange={setFilter} options={[{ value: 'open', label: 'Open' }, { value: 'today', label: 'Due' }, { value: 'done', label: 'Done' }]} />
        {filter === 'done' && shown.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => undoable(`Cleared ${shown.length} done`, ['todos'], () => setTodos((t) => t.filter((x) => !x.done)))}>
            Clear done
          </Button>
        )}
      </div>
      <div className="mt-3">
        {shown.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={<ListTodo size={22} />} title={filter === 'done' ? 'Nothing finished yet' : 'All clear'} />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            <AnimatePresence initial={false}>
              {shown.map((t) => (
                <TodoItem
                  key={t.id}
                  todo={t}
                  onToggle={() => setTodos((all) => all.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                  onDelete={() => undoable('Deleted to-do', ['todos'], () => setTodos((all) => all.filter((x) => x.id !== t.id)))}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </Card>
  )
}
