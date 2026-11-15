import { Link } from 'react-router-dom'
import { site } from '../../data/site'
import { ToothIcon } from '../ui/ToothIcon'

export function Brand() {
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label="Home">
      <span className="flex size-9 items-center justify-center rounded-xl bg-brand-500 text-on-brand transition-transform duration-300 group-hover:-rotate-12">
        <ToothIcon size={18} />
      </span>
      <span className="font-display text-xl tracking-tight whitespace-nowrap">{site.appName}</span>
    </Link>
  )
}
