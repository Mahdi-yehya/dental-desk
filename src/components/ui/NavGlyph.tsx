import { CalendarClock, CalendarDays, GraduationCap, House, Layers, Settings, ShieldCheck } from 'lucide-react'
import type { NavIcon } from '../../data/site'

export function NavGlyph({ icon, size = 20 }: { icon: NavIcon; size?: number }) {
  switch (icon) {
    case 'today':
      return <House size={size} />
    case 'flashcards':
      return <Layers size={size} />
    case 'exams':
      return <CalendarClock size={size} />
    case 'grades':
      return <GraduationCap size={size} />
    case 'planner':
      return <CalendarDays size={size} />
    case 'settings':
      return <Settings size={size} />
    case 'review':
      return <ShieldCheck size={size} />
  }
}
