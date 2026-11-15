import { ArrowUpRight, MessageCircle } from 'lucide-react'

/** The way into the assistant: looks like a message box, opens the chat. */
export function AskBar({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group flex w-full cursor-pointer items-center gap-4 rounded-3xl border border-brand-200 bg-surface p-4 text-left shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lift sm:p-5"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-500 text-on-brand transition-transform duration-300 group-hover:-rotate-6">
        <MessageCircle size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Got a mark back?</span>
        <span className="block truncate text-sm text-muted">Tell the assistant, like “18/20 physio quiz”</span>
      </span>
      <ArrowUpRight size={18} className="shrink-0 text-brand-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </button>
  )
}
