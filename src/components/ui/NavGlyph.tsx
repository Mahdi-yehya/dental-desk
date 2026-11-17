import { CalendarClock, CalendarDays, GraduationCap, House, MessageCircle, Settings, ShieldCheck, Trophy } from 'lucide-react'
import type { NavIcon } from '../../data/site'

export function NavGlyph({ icon, size = 20 }: { icon: NavIcon; size?: number }) {
  switch (icon) {
    case 'today':
      return <House size={size} />
    case 'chat':
      return <MessageCircle size={size} />
    case 'exams':
      return <CalendarClock size={size} />
    case 'grades':
      return <GraduationCap size={size} />
    case 'planner':
      return <CalendarDays size={size} />
    case 'quiz':
      return <Trophy size={size} />
    case 'settings':
      return <Settings size={size} />
    case 'admin':
      return <ShieldCheck size={size} />
  }
}
