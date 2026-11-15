import { useCallback, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { RouterProvider } from 'react-router-dom'
import { router } from './router'
import { LoadingScreen } from '../components/layout/LoadingScreen'
import { IntroContext } from './introContext'
import { useApplyTheme } from '../hooks/useTheme'
import { ToastHost } from '../components/ui/Toast'

const SEEN_KEY = 'fatima-desk:intro-seen'

function introSeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function App() {
  useApplyTheme()
  const [loading, setLoading] = useState(() => !introSeen())
  const done = useCallback(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, '1')
    } catch {
      // ignore
    }
    setLoading(false)
  }, [])

  return (
    <>
      <AnimatePresence>{loading && <LoadingScreen key="loader" onDone={done} />}</AnimatePresence>
      <IntroContext.Provider value={!loading}>
        <RouterProvider router={router} />
      </IntroContext.Provider>
      <ToastHost />
    </>
  )
}
