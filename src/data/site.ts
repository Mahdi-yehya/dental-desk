/**
 * The app's name lives here (and only here).
 * index.html and the phone-install manifest read it too (see vite.config.ts).
 */
export const site = {
  appName: 'Dental Desk',
  shortName: 'Desk',
  tagline: 'Grades, exam planning, requirements and a class chat for dentistry students.',
  /** the live address, used in link previews and invites */
  url: 'https://thedentaldesk.app',
  /** the big line on link previews (WhatsApp, Instagram, iMessage) */
  shareTitle: 'Dental Desk: know what you need on the final',
  /** the title in Google results and the browser tab: the name first, so searching "Dental Desk" finds it */
  searchTitle: 'Dental Desk: grades, requirements and class chat for BAU dentistry students',
  /** shown on the privacy page for questions and data requests; empty = hidden */
  contactEmail: 'mahdiyehya234@gmail.com',
  /** shown on the loading screen and in the footer */
  author: 'Mahdi Yehya',
  /** shown on the front page and the privacy page */
  disclaimer: 'An independent student project. Not affiliated with or endorsed by Beirut Arab University.',
}

/** "Invite your class": what the phone's share sheet sends */
export const invite = {
  button: 'Invite your class',
  hint: 'Chat gets better with every classmate who joins.',
  text: 'I’m using Dental Desk for grades, exam planning and our class chat. It shows exactly what you need on the final. Join here:',
  courseText: (code: string) => `Join our ${code} chat on Dental Desk so we can help each other before the exam:`,
  copied: 'Link copied. Paste it in your class group.',
  /** under the button: who joined through the student's own link */
  broughtNone: 'Your link is personal: classmates who join with it show up here.',
  brought: (n: number, names: string[]) =>
    `You brought ${n} classmate${n === 1 ? '' : 's'}${names.length ? `: ${names.slice(0, 3).join(', ')}${n > 3 ? ` and ${n - 3} more` : ''}` : ''}`,
}

export type NavIcon = 'today' | 'chat' | 'exams' | 'grades' | 'planner' | 'quiz' | 'settings' | 'admin'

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
  { to: '/quiz', label: 'Quiz', icon: 'quiz', mobile: false },
  { to: '/admin', label: 'Admin', icon: 'admin', mobile: false, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: 'settings', mobile: false },
]
