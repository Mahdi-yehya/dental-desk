import { useEffect, useState, type ReactNode } from 'react'
import { WifiOff } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { classText } from '../../data/classShare'
import { useSync } from '../../lib/sync'
import { classAvailable } from './api'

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

/** Can the class library be reached right now? */
export function useClassReady() {
  const { userId } = useSync()
  const online = useOnline()
  if (!classAvailable() || !userId) return { ready: false, reason: classText.signedOut }
  if (!online) return { ready: false, reason: classText.offline }
  return { ready: true, reason: '', userId }
}

/** Shows its children only when the class library can be reached. */
export function ClassGate({ children }: { children: ReactNode }) {
  const { ready, reason } = useClassReady()
  if (!ready) return <EmptyState icon={<WifiOff size={22} />} title="Not available right now" hint={reason} />
  return <>{children}</>
}
