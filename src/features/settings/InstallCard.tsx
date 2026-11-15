import { Download, Share, SquarePlus } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { isInstalled, isIOS, promptInstall, useInstallPrompt } from '../../lib/install'

/** How to put the app on the home screen, for whichever phone the student has. */
export function InstallCard() {
  const prompt = useInstallPrompt()

  if (isInstalled()) {
    return (
      <Card>
        <CardTitle>On your phone</CardTitle>
        <p className="text-sm text-muted">Installed. Open it from the home screen icon any time, even offline.</p>
      </Card>
    )
  }

  return (
    <Card>
      <CardTitle>Install on your phone</CardTitle>
      <p className="mb-4 text-sm text-muted">Get an app icon on the home screen. It opens full screen and works offline.</p>
      {prompt ? (
        <Button icon={<Download size={16} />} onClick={promptInstall}>
          Install app
        </Button>
      ) : isIOS() ? (
        <ol className="space-y-2 text-sm">
          <li className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Share size={14} />
            </span>
            In Safari, tap Share
          </li>
          <li className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <SquarePlus size={14} />
            </span>
            Choose “Add to Home Screen”
          </li>
        </ol>
      ) : (
        <p className="text-sm">
          On your phone, open the site and use the browser menu: <span className="font-semibold">Install app</span> or{' '}
          <span className="font-semibold">Add to Home Screen</span>.
        </p>
      )}
    </Card>
  )
}
