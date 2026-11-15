import { usePersistentState } from '../../hooks/usePersistentState'

export type BlockKind = 'lecture' | 'lab' | 'study' | 'personal'

export interface ScheduleBlock {
  id: string
  title: string
  /** Monday = 0 */
  day: number
  start: string // "09:00"
  end: string
  kind: BlockKind
  place?: string
}

export interface Todo {
  id: string
  text: string
  due?: string
  done: boolean
  createdAt: number
}

export const BLOCK_KINDS: { value: BlockKind; label: string }[] = [
  { value: 'lecture', label: 'Lecture' },
  { value: 'lab', label: 'Lab / practical' },
  { value: 'study', label: 'Study' },
  { value: 'personal', label: 'Personal' },
]

/** One accent color, four intensities. */
export const blockStyle: Record<BlockKind, string> = {
  lecture: 'bg-brand-500 text-on-brand',
  lab: 'bg-brand-200 text-brand-800',
  study: 'bg-surface text-brand-700 border border-brand-300',
  personal: 'border border-line bg-paper text-ink',
}

export const useBlocks = () => usePersistentState<ScheduleBlock[]>('blocks', [])
export const useTodos = () => usePersistentState<Todo[]>('todos', [])

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}
