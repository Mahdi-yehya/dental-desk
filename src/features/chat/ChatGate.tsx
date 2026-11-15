import { useEffect, useState, type ReactNode } from 'react'
import { WifiOff } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { chatText } from '../../data/chat'
import { useSync } from '../../lib/sync'
import { chatAvailable } from './api'
import { RulesGate } from './ChatRules'

export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

/** Can Chat be reached right now? */
export function useChatReady() {
  const { userId } = useSync()
  const online = useOnline()
  if (!chatAvailable() || !userId) return { ready: false, reason: chatText.signedOut }
  if (!online) return { ready: false, reason: chatText.offline }
  return { ready: true, reason: '', userId }
}

/** Shows its children only when Chat can be reached. */
export function ChatGate({ children }: { children: ReactNode }) {
  const { ready, reason } = useChatReady()
  if (!ready) return <EmptyState icon={<WifiOff size={22} />} title="Not available right now" hint={reason} />
  return (
    <>
      <RulesGate />
      {children}
    </>
  )
}
