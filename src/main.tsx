import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './styles/index.css'
import './lib/install'
import { initSync } from './lib/sync'
import { startUsageTracking } from './lib/usage'
import { captureReferral } from './lib/referral'
import { peekValue, removeValue } from './lib/storage'

// Flashcards were removed from the app: forget them on this device. The deletion syncs
// to the account like any other, so they can't come back from another device.
for (const key of ['decks', 'cards']) if (peekValue(key) !== undefined) removeValue(key)

captureReferral()
initSync()
// minutes in the app per day, for the admin page (shown on the privacy page)
startUsageTracking()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
