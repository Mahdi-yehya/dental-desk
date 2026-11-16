import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { ArrowRight, CalendarClock, GraduationCap, MessageCircle } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useMemo, type PointerEvent } from 'react'
import { site, nav } from '../../data/site'
import { Brand } from '../../components/layout/Brand'
import { ThemeToggle } from '../../components/layout/ThemeToggle'
import { Button } from '../../components/ui/Button'
import { useIntroDone } from '../../app/introContext'
import { useExams } from '../exams/store'
import { useThreads } from '../chat/unread'
import { useSemesters } from '../grades/store'
import { useSetupDone } from '../setup/store'
import { useSync } from '../../lib/sync'
import { cgpa, formatGpa } from '../../lib/gpa'
import { daysUntil, relativeDays, todayKey } from '../../lib/dates'
import { FloatingChip } from './FloatingChip'
import { Tooth3D } from './Tooth3D'

const ease = [0.22, 1, 0.36, 1] as const

/** Public front page: a 3D tooth you can turn, with what the app does floating around it. */
export function LandingPage() {
  const ready = useIntroDone()
  const navigate = useNavigate()
  const [setupDone] = useSetupDone()
  const account = useSync()
  const [exams] = useExams()
  const { unread } = useThreads()
  const [semesters] = useSemesters()

  // returning students see their own numbers; new visitors see what each feature does
  const chips = useMemo(() => {
    const today = todayKey()
    const next = exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]
    const g = cgpa(semesters)
    return {
      grades: g === null ? 'Just type a mark' : `CGPA ${formatGpa(g)}`,
      exam: next ? `${next.title} ${relativeDays(daysUntil(next.date)).toLowerCase()}` : 'Countdowns & timer',
      chat: unread.length ? `${unread.length} thread${unread.length === 1 ? '' : 's'} with new replies` : 'Ask your class',
    }
  }, [exams, unread.length, semesters])

  // pointer or finger → tilt, smoothed with springs
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { damping: 20, stiffness: 110 })
  const sy = useSpring(my, { damping: 20, stiffness: 110 })
  const rotateY = useTransform(sx, [-0.5, 0.5], [-32, 32])
  const rotateX = useTransform(sy, [-0.5, 0.5], [18, -18])
  const nameX = useTransform(sx, [-0.5, 0.5], [40, -40])
  const shadowX = useTransform(sx, [-0.5, 0.5], [30, -30])
  const shadowScale = useTransform(sy, [-0.5, 0.5], [0.8, 1.15])

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  const reset = () => {
    mx.set(0)
    my.set(0)
  }

  // signed-out visitors are sent to create an account; students go straight in
  const signedIn = account.status === 'off' || !!account.userId
  const cta = signedIn ? (setupDone ? 'Open my desk' : 'Continue setup') : 'Create account'
  const ctaTo = signedIn ? '/today' : '/login?mode=signup'
  const quickLinks = nav.filter((n) => n.to !== '/today' && n.to !== '/settings' && !n.adminOnly)

  return (
    <div className="relative flex h-dvh min-h-[620px] flex-col overflow-hidden bg-paper">
      <header className="relative z-20 flex items-center justify-between px-5 py-5 sm:px-10 sm:py-7">
        <Brand />
        <div className="flex items-center gap-4">
          <Link
            to={signedIn ? '/today' : '/login'}
            className={`group items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-muted transition-colors hover:text-brand-700 ${signedIn ? 'hidden sm:flex' : 'flex'}`}
          >
            {signedIn ? 'Open my desk' : 'Sign in'}
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {/* 3D stage */}
      <div
        className="relative flex flex-1 touch-none items-center justify-center"
        style={{ perspective: 1200 }}
        onPointerMove={onMove}
        onPointerLeave={reset}
        onPointerUp={(e) => e.pointerType === 'touch' && reset()}
      >
        {/* the app name, far behind */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 font-display leading-none tracking-tighter whitespace-nowrap text-brand-100 select-none"
          style={{ x: nameX, translateX: '-50%', translateY: '-55%', fontSize: 'clamp(4.5rem, 17vw, 13rem)' }}
          initial={{ opacity: 0 }}
          animate={ready ? { opacity: 1 } : {}}
          transition={{ duration: 1 }}
        >
          {site.appName}
        </motion.div>

        {/* shadow on the floor, moving with the tilt */}
        <motion.div
          aria-hidden="true"
          className="absolute top-[68%] h-6 w-40 rounded-full bg-ink/15 blur-xl sm:w-56"
          style={{ x: shadowX, scaleX: shadowScale }}
          initial={{ opacity: 0 }}
          animate={ready ? { opacity: 1 } : {}}
          transition={{ delay: 0.8 }}
        />

        {/* outer layer: one turn as the page opens; inner layer: live tilt */}
        <motion.div
          className="relative preserve-3d"
          initial={{ opacity: 0, rotateY: -200, y: 30 }}
          animate={ready ? { opacity: 1, rotateY: 0, y: 0 } : {}}
          transition={{ duration: 1.6, ease }}
        >
          <motion.div className="relative preserve-3d" style={{ rotateX, rotateY }}>
            <Tooth3D className="w-[min(56vw,240px)]" />

            <FloatingChip
              to="/grades"
              icon={<GraduationCap size={16} />}
              label="Grades"
              value={chips.grades}
              depth={120}
              delay={1.1}
              show={ready}
              className="-top-[10%] -left-[22%] sm:top-[2%] sm:-left-[105%]"
            />
            <FloatingChip
              to="/chat"
              icon={<MessageCircle size={16} />}
              label="Chat"
              value={chips.chat}
              depth={150}
              delay={1.25}
              show={ready}
              className="-right-[22%] -bottom-[8%] sm:top-[30%] sm:bottom-auto sm:-right-[100%]"
            />
            <FloatingChip
              to="/exams"
              icon={<CalendarClock size={16} />}
              label="Exams"
              value={chips.exam}
              depth={60}
              delay={1.55}
              show={ready}
              className="bottom-[6%] -left-[95%] hidden sm:block"
            />
          </motion.div>
        </motion.div>
      </div>

      {/* one line + the way in */}
      <motion.footer
        className="relative z-20 flex flex-col items-center gap-4 px-5 pb-8 text-center sm:pb-10"
        initial={{ opacity: 0, y: 20 }}
        animate={ready ? { opacity: 1, y: 0 } : {}}
        transition={{ delay: 1.2, duration: 0.7, ease }}
      >
        <h1 className="font-display text-3xl leading-tight tracking-tight sm:text-5xl">Dentistry, organized.</h1>
        <p className="max-w-md text-sm text-muted sm:text-base">{site.tagline}</p>
        <Button size="lg" onClick={() => navigate(ctaTo)} icon={<ArrowRight size={18} />} className="mt-1 flex-row-reverse">
          {cta}
        </Button>
        <nav className="mt-1 flex flex-wrap justify-center gap-x-5 gap-y-2">
          {quickLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="relative text-xs font-semibold text-muted transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-brand-500 after:transition-transform hover:text-brand-700 hover:after:scale-x-100"
            >
              {l.label}
            </Link>
          ))}
          <Link to="/privacy" className="text-xs font-semibold text-muted transition-colors hover:text-brand-700">
            Privacy
          </Link>
        </nav>
        <p className="text-xs font-semibold text-muted">
          Made by <span className="text-ink">{site.author}</span>
        </p>
        <p className="max-w-xs text-[11px] leading-snug text-muted/80">{site.disclaimer}</p>
      </motion.footer>
    </div>
  )
}
