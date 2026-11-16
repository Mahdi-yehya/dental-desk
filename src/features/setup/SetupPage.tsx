import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Minus, Plus } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { cn } from '../../components/ui/cn'
import { ToothIcon } from '../../components/ui/ToothIcon'
import { site } from '../../data/site'
import { useProfile, YEARS } from '../profile/store'
import { uid } from '../../lib/id'
import { useSubjects } from '../settings/store'
import { useSemesters } from '../grades/store'
import { useSetupDone } from './store'
import { ThemeToggle } from '../../components/layout/ThemeToggle'
import { facultyElectives, planFor } from '../../data/curriculum'
import { gradesText } from '../../data/grades'

const ease = [0.22, 1, 0.36, 1] as const

interface Row {
  key: string
  code?: string
  name: string
  credits: number
  on: boolean
  elective?: 'university' | 'faculty'
}

/** Four short steps on first visit: your name, your year and semester, your courses with credits, done. */
export function SetupPage() {
  const navigate = useNavigate()
  const [, setSubjects] = useSubjects()
  const [semesters, setSemesters] = useSemesters()
  const [, setDone] = useSetupDone()
  const [profile, setProfile] = useProfile()
  // the name usually comes from creating the account; then setup starts at the year
  const [step, setStep] = useState(profile.name.trim() ? 1 : 0)
  const [dir, setDir] = useState(1)
  const [studentName, setStudentName] = useState(profile.name)
  const [year, setYear] = useState<number | undefined>(profile.year)
  const [term, setTerm] = useState(1)
  const name = year ? `Year ${year} · Semester ${term}` : `Semester ${term}`
  const [rows, setRows] = useState<Row[]>([])
  const [rowsFor, setRowsFor] = useState('')
  const [custom, setCustom] = useState('')
  const plan = year ? planFor(year, term) : undefined

  const go = (n: number) => {
    setDir(n > step ? 1 : -1)
    setStep(n)
  }
  // the official courses for the chosen year + semester, all ticked, with their credits
  const startCourses = () => {
    const key = `${year}.${term}`
    if (rowsFor !== key) {
      setRows(
        (plan?.courses ?? []).map((c, i) => ({
          key: c.code ?? `${c.elective}-${i}`,
          code: c.code,
          name: c.elective ? '' : c.title,
          credits: c.credits,
          on: true,
          elective: c.elective,
        })),
      )
      setRowsFor(key)
    }
    go(2)
  }
  // university electives differ per student and may be several courses: they type each one
  const addUniversityElective = () =>
    setRows((rs) => [...rs, { key: `university-${uid()}`, name: '', credits: 3, on: true, elective: 'university' }])
  // reads the latest value, so quick repeated taps all count
  const bump = (key: string, delta: number) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, credits: Math.min(12, Math.max(0.5, r.credits + delta)) } : r)))
  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const addCustom = (e: FormEvent) => {
    e.preventDefault()
    const n = custom.trim()
    if (!n) return
    setRows((rs) => [...rs, { key: `custom-${uid()}`, name: n, credits: 2, on: true }])
    setCustom('')
  }
  const chosen = rows
    .filter((r) => r.on)
    .map((r) => ({ ...r, name: r.name.trim() || (r.elective === 'faculty' ? 'Faculty Elective' : 'University Elective') }))
  const credits = chosen.reduce((a, r) => a + r.credits, 0)

  const saveProfile = () => setProfile({ ...profile, name: studentName.trim() || profile.name, year: year ?? profile.year })

  const finish = () => {
    saveProfile()
    if (chosen.length) {
      setSemesters([
        ...semesters,
        {
          id: uid(),
          name,
          number: plan?.number,
          courses: chosen.map((r) => ({ id: uid(), code: r.code, name: r.name, credits: r.credits, mode: 'marks', assessments: [] })),
        },
      ])
      // the subject menus (exams, focus timer) list this semester's courses
      setSubjects([...new Set(chosen.filter((r) => !r.elective || r.code).map((r) => r.name))])
    }
    setDone(true)
    // straight to the courses, where the first mark goes; Today has nothing to show a new student yet
    navigate(chosen.length ? '/grades' : '/today')
  }
  const skip = () => {
    saveProfile()
    setDone(true)
    navigate('/today')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper px-5 py-6 sm:px-10">
      <header className="flex items-center justify-between">
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-500 text-on-brand">
          <ToothIcon size={18} />
        </span>
        <div className="flex gap-1.5" aria-label={`Step ${step + 1} of 4`}>
          {[0, 1, 2, 3].map((i) => (
            <motion.span key={i} className="h-1.5 rounded-full bg-brand-200" animate={{ width: i === step ? 28 : 8, backgroundColor: i <= step ? 'var(--color-brand-500)' : 'var(--color-brand-200)' }} />
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button onClick={skip} className="cursor-pointer text-sm font-semibold text-muted hover:text-ink">
            Skip
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-10">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.section
            key={step}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.35, ease }}
          >
            {step === 0 && (
              <>
                <p className="mb-3 text-xs font-bold tracking-[0.16em] text-brand-500 uppercase">Welcome to {site.appName}</p>
                <h1 className="font-display text-5xl leading-[1.05] tracking-tight sm:text-6xl">
                  Hi.<br />
                  <span className="text-muted">What’s your name?</span>
                </h1>
                <Input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && studentName.trim() && go(1)}
                  placeholder="Your first name"
                  autoComplete="given-name"
                  className="mt-8 h-14 text-lg"
                  aria-label="Your name"
                  autoFocus
                />
              </>
            )}

            {step === 1 && (
              <>
                <p className="mb-3 text-xs font-bold tracking-[0.16em] text-brand-500 uppercase">Setup · 2 of 4</p>
                <h1 className="font-display text-5xl leading-[1.05] tracking-tight sm:text-6xl">
                  Nice to meet you{studentName.trim() ? `, ${studentName.trim().split(/\s+/)[0]}` : ''}.<br />
                  <span className="text-muted">Which year are you in?</span>
                </h1>
                <div className="mt-8 flex gap-2 sm:gap-3" role="radiogroup" aria-label="Year">
                  {YEARS.map((y, i) => (
                    <motion.button
                      key={y}
                      role="radio"
                      aria-checked={year === y}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 + i * 0.04 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setYear(y)}
                      className={cn(
                        'flex size-14 cursor-pointer flex-col items-center justify-center rounded-2xl border transition-colors sm:size-[4.5rem]',
                        year === y ? 'border-brand-500 bg-brand-500 text-on-brand shadow-lift' : 'border-line bg-surface hover:border-brand-300',
                      )}
                    >
                      <span className="font-display text-3xl leading-none">{y}</span>
                      <span className={cn('text-[10px] font-bold tracking-wider uppercase', year === y ? 'text-on-brand/80' : 'text-muted')}>Year</span>
                    </motion.button>
                  ))}
                </div>
                <p className="mt-8 mb-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">Semester</p>
                <div className="inline-flex rounded-2xl bg-brand-50 p-1" role="radiogroup" aria-label="Semester">
                  {[1, 2].map((t) => (
                    <button
                      key={t}
                      role="radio"
                      aria-checked={term === t}
                      onClick={() => setTerm(t)}
                      className={cn('relative cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors', term === t ? 'text-ink' : 'text-muted hover:text-ink')}
                    >
                      {term === t && <motion.span layoutId="setup-term" className="absolute inset-0 rounded-xl bg-surface shadow-soft" />}
                      <span className="relative">Semester {t}</span>
                    </button>
                  ))}
                </div>
                {semesters.length > 0 && (
                  <p className="mt-3 text-sm text-muted">
                    You already have {semesters.map((s) => s.name).join(', ')}. Add a new one, or skip the courses step to keep things as they are.
                  </p>
                )}
              </>
            )}

            {step === 2 && (
              <>
                <p className="mb-3 text-xs font-bold tracking-[0.16em] text-brand-500 uppercase">Setup · 3 of 4</p>
                <h1 className="font-display text-4xl leading-tight tracking-tight sm:text-5xl">Your courses</h1>
                <p className="mt-2 text-sm text-muted">
                  {plan ? `${name}: semester ${plan.number} of 10 in the study plan. Untick any you’re not taking.` : 'Add the courses you’re taking.'}
                </p>

                {rows.length > 0 && (
                  <ul className="mt-6 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
                    {rows.map((r, i) => (
                      <motion.li
                        key={r.key}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(i * 0.03, 0.3) }}
                        className={cn('flex items-center gap-3 px-3 py-2.5 transition-opacity sm:px-4', !r.on && 'opacity-50')}
                      >
                        <button
                          role="checkbox"
                          aria-checked={r.on}
                          aria-label={`Taking ${r.name || 'this elective'}`}
                          onClick={() => update(r.key, { on: !r.on })}
                          className={cn(
                            'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 transition-colors active:scale-90',
                            r.on ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-brand-200',
                          )}
                        >
                          {r.on && <Check size={14} strokeWidth={3} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          {r.elective === 'faculty' ? (
                            <select
                              value={r.code ?? ''}
                              onChange={(e) => {
                                const f = facultyElectives.find((x) => x.code === e.target.value)
                                update(r.key, f ? { code: f.code, name: f.title, credits: f.credits } : { code: undefined, name: '' })
                              }}
                              className="w-full cursor-pointer truncate rounded-lg border border-line bg-paper px-2 py-1.5 text-sm font-semibold focus:border-brand-400 focus:outline-none"
                              aria-label="Faculty elective"
                            >
                              <option value="">Faculty elective: choose…</option>
                              {facultyElectives.map((f) => (
                                <option key={f.code} value={f.code}>
                                  {f.code} · {f.title} ({f.credits} cr)
                                </option>
                              ))}
                            </select>
                          ) : r.elective === 'university' ? (
                            <input
                              value={r.name}
                              onChange={(e) => update(r.key, { name: e.target.value })}
                              placeholder="Type your university elective, e.g. First Aid"
                              className="w-full rounded-lg border border-line bg-paper px-2 py-1.5 text-base font-semibold lg:text-sm placeholder:font-normal placeholder:text-muted focus:border-brand-400 focus:outline-none"
                              aria-label="University elective name"
                            />
                          ) : (
                            <>
                              <p className="line-clamp-2 text-sm leading-snug font-semibold">{r.name}</p>
                              {r.code && <p className="font-mono text-[11px] text-muted">{r.code}</p>}
                            </>
                          )}
                        </div>
                        <span className="flex shrink-0 items-center gap-1">
                          <button
                            aria-label={`Fewer credits for ${r.name || 'elective'}`}
                            onClick={() => bump(r.key, -1)}
                            className="flex size-7 cursor-pointer items-center justify-center rounded-lg bg-brand-50 text-brand-700 active:scale-90"
                          >
                            <Minus size={12} />
                          </button>
                          <span className="w-9 text-center text-sm font-semibold tabular-nums">
                            {r.credits}
                            <span className="text-[10px] font-normal text-muted"> cr</span>
                          </span>
                          <button
                            aria-label={`More credits for ${r.name || 'elective'}`}
                            onClick={() => bump(r.key, 1)}
                            className="flex size-7 cursor-pointer items-center justify-center rounded-lg bg-brand-50 text-brand-700 active:scale-90"
                          >
                            <Plus size={12} />
                          </button>
                        </span>
                      </motion.li>
                    ))}
                  </ul>
                )}

                {plan?.courses.some((c) => c.elective === 'university') && (
                  <button
                    onClick={addUniversityElective}
                    className="mt-3 flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
                  >
                    <Plus size={14} /> Another university elective
                  </button>
                )}
                <form onSubmit={addCustom} className="mt-4 flex gap-2">
                  <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Another course (e.g. repeating one)" />
                  <Button type="submit" variant="secondary" icon={<Plus size={16} />} disabled={!custom.trim()}>
                    Add
                  </Button>
                </form>
                {chosen.length > 0 && (
                  <p className="mt-4 text-sm font-semibold text-muted">
                    {chosen.length} course{chosen.length === 1 ? '' : 's'} · {credits} credits
                  </p>
                )}
              </>
            )}

            {step === 3 && (
              <div className="text-center">
                <motion.div
                  initial={{ scale: 0.6, rotate: -20, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', damping: 12, delay: 0.1 }}
                  className="mx-auto flex size-20 items-center justify-center rounded-3xl bg-brand-500 text-on-brand shadow-lift"
                >
                  <Check size={36} strokeWidth={3} />
                </motion.div>
                <h1 className="mt-8 font-display text-5xl tracking-tight">All set.</h1>
                <p className="mt-3 text-muted">
                  {chosen.length
                    ? `${name}: ${chosen.length} course${chosen.length === 1 ? '' : 's'}, ${credits} credits.`
                    : 'You can add courses any time on the Grades page.'}
                </p>
                {chosen.length > 0 && <p className="mt-1 text-sm text-muted">{gradesText.setupDone}</p>}
              </div>
            )}
          </motion.section>
        </AnimatePresence>
      </main>

      <footer className="mx-auto flex w-full max-w-xl items-center justify-between pb-[env(safe-area-inset-bottom)]">
        {step > 0 ? (
          <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => go(step - 1)}>
            Back
          </Button>
        ) : (
          <span />
        )}
        {step < 3 ? (
          <Button
            size="lg"
            onClick={() => (step === 1 ? startCourses() : go(step + 1))}
            icon={<ArrowRight size={18} />}
            className="flex-row-reverse"
            disabled={(step === 0 && !studentName.trim()) || (step === 1 && !year)}
          >
            {step === 2 && chosen.length === 0 ? 'Skip courses' : 'Next'}
          </Button>
        ) : (
          <Button size="lg" onClick={finish} icon={<ArrowRight size={18} />} className="flex-row-reverse">
            {chosen.length ? gradesText.setupButton : 'Open my desk'}
          </Button>
        )}
      </footer>
    </div>
  )
}
