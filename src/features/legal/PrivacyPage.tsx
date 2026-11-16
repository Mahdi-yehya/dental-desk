import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, Check } from 'lucide-react'
import { Brand } from '../../components/layout/Brand'
import { ThemeToggle } from '../../components/layout/ThemeToggle'
import { Reveal } from '../../components/ui/Reveal'
import { privacy } from '../../data/privacy'
import { site } from '../../data/site'
import { chatCode } from '../../data/chat'
import { RulesList } from '../chat/ChatRules'

/** Public page: what the app stores, where, who can see it, and how to delete it. */
export function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="flex items-center justify-between px-5 py-5 sm:px-10 sm:py-7">
        <Brand />
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-2xl px-5 pt-6 pb-20 sm:pt-10">
        <button
          onClick={() => (history.length > 1 ? history.back() : undefined)}
          className="mb-6 flex cursor-pointer items-center gap-1 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft size={14} /> Back
        </button>
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mb-2 text-xs font-bold tracking-[0.16em] text-brand-500 uppercase">
          Privacy · updated {privacy.updated}
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="font-display text-4xl leading-tight tracking-tight sm:text-5xl"
        >
          Your data stays yours.
        </motion.h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{privacy.intro}</p>

        <div className="mt-10 space-y-5">
          {privacy.sections.map((section, i) => (
            <Reveal key={section.title} delay={Math.min(i * 0.04, 0.2)}>
              <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
                <h2 className="font-display text-2xl">{section.title}</h2>
                <ul className="mt-4 space-y-3">
                  {section.points.map((point) => (
                    <li key={point} className="flex gap-3 text-sm leading-relaxed">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-600">
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </Reveal>
          ))}

          <Reveal>
            <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
              <h2 className="font-display text-2xl">{chatCode.title}</h2>
              <p className="mt-3 mb-4 text-sm text-muted">{chatCode.intro}</p>
              <RulesList />
              <p className="mt-4 text-xs text-muted">{chatCode.outro}</p>
            </section>
          </Reveal>

          {site.contactEmail && (
            <Reveal>
              <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
                <h2 className="font-display text-2xl">Questions</h2>
                <p className="mt-3 text-sm leading-relaxed">
                  Questions about your data, or want something removed? Email{' '}
                  <a href={`mailto:${site.contactEmail}`} className="font-semibold text-brand-700 underline underline-offset-2">
                    {site.contactEmail}
                  </a>
                  .
                </p>
              </section>
            </Reveal>
          )}
        </div>

        <p className="mt-10 text-center text-xs leading-relaxed text-muted">
          <Link to="/" className="font-semibold hover:text-ink">
            {site.appName}
          </Link>
          <span className="block">Made by {site.author}</span>
          <span className="block">{site.disclaimer}</span>
        </p>
      </main>
    </div>
  )
}
