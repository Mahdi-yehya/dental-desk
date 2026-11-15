/**
 * The app's name lives here (and only here).
 * index.html and the phone-install manifest read it too (see vite.config.ts).
 */
export const site = {
  appName: 'Dental Desk',
  shortName: 'Desk',
  tagline: 'Grades, exam planning and a help chat for dentistry students.',
  /** shown on the privacy page for questions and data requests; empty = hidden */
  contactEmail: 'mahdiyehya234@gmail.com',
  /** shown on the front page and the privacy page */
  disclaimer: 'An independent student project. Not affiliated with or endorsed by Beirut Arab University.',
}

export type NavIcon = 'today' | 'chat' | 'exams' | 'grades' | 'planner' | 'settings' | 'admin'

export interface NavItem {
  to: string
  label: string
  icon: NavIcon
  /** shown in the mobile bottom bar */
  mobile: boolean
  /** the raised button in the middle of the mobile bar */
  featured?: boolean
  /** only the admin sees it */
  adminOnly?: boolean
}

export const nav: NavItem[] = [
  { to: '/today', label: 'Today', icon: 'today', mobile: true },
  { to: '/grades', label: 'Grades', icon: 'grades', mobile: true, featured: true },
  { to: '/chat', label: 'Chat', icon: 'chat', mobile: true },
  { to: '/exams', label: 'Exams & focus', icon: 'exams', mobile: true },
  { to: '/planner', label: 'Planner', icon: 'planner', mobile: true },
  { to: '/admin', label: 'Admin', icon: 'admin', mobile: false, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: 'settings', mobile: false },
]
