import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { c, display, easeOut, FPS, sans, softShadow, TOOTH_PATH } from './theme'

/** The phone screen is laid out at a real phone size (390×844) and scaled up as a whole. */
export const SCREEN_W = 390
export const SCREEN_H = 844

export const fadeIn = (frame: number, start: number, len = 12) =>
  interpolate(frame, [start, start + len], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut })

export const rise = (frame: number, start: number, dist = 16, len = 14) =>
  interpolate(frame, [start, start + len], [dist, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut })

export const isVertical = () => {
  const { width, height } = useVideoConfig()
  return height > width
}

export function Tooth({ size, color, stroke = 9 }: { size: number; color: string; stroke?: number }) {
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120">
      <path d={TOOTH_PATH} fill="none" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
    </svg>
  )
}

/** Lucide icons the app uses, drawn inline. */
const paths: Record<string, ReactNode> = {
  home: <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  chat: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  cap: (
    <>
      <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
      <path d="M22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
    </>
  ),
  timer: (
    <>
      <line x1="10" x2="14" y1="2" y2="2" />
      <line x1="12" x2="15" y1="14" y2="11" />
      <circle cx="12" cy="14" r="8" />
    </>
  ),
  calendar: (
    <>
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  plus: <path d="M5 12h14M12 5v14" />,
  back: <path d="m12 19-7-7 7-7M19 12H5" />,
  check: <path d="M20 6 9 17l-5-5" />,
  settings: (
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </>
  ),
  calc: (
    <>
      <rect width="16" height="20" x="4" y="2" rx="2" />
      <path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
    </>
  ),
  reply: <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2zM18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />,
  share: <path d="M12 2v13M16 6l-4-4-4 4M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />,
  plusSquare: (
    <>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M8 12h8M12 8v8" />
    </>
  ),
  copy: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  star: <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />,
  book: <path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  tabs: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <rect width="14" height="14" x="2" y="2" rx="2" />
    </>
  ),
  camera: (
    <>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  mail: (
    <>
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </>
  ),
  map: <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0zM15 5.764v15M9 3.236v15" />,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
    </>
  ),
  image: (
    <>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </>
  ),
}

export function Icon({ name, size = 18, color = 'currentColor', width = 2 }: { name: keyof typeof paths; size?: number; color?: string; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

/** The app's top bar on a phone. */
export function AppHeader() {
  return (
    <div style={{ height: 64, display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', borderBottom: `1px solid ${c.line}`, background: c.paper }}>
      <div style={{ width: 36, height: 36, borderRadius: 11, background: c.brand500, display: 'grid', placeItems: 'center' }}>
        <Tooth size={17} color={c.onBrand} />
      </div>
      <span style={{ fontFamily: display, fontSize: 21, color: c.ink }}>Dental Desk</span>
      <span style={{ marginLeft: 'auto', color: c.muted }}>
        <Icon name="settings" size={18} />
      </span>
      <span style={{ width: 38, height: 38, borderRadius: 12, border: `1px solid ${c.line}`, background: c.surface, display: 'grid', placeItems: 'center', color: c.ink }}>
        <Icon name="sun" size={17} />
      </span>
    </div>
  )
}

/** The bottom bar, with Grades raised in the middle. */
export function BottomNav({ active }: { active: 'today' | 'chat' | 'grades' }) {
  const item = (key: string, icon: keyof typeof paths, label: string) => (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, color: active === key ? c.ink : c.muted, fontSize: 10.5, fontWeight: active === key ? 700 : 500, position: 'relative', paddingTop: 10 }}>
      {active === key && <span style={{ position: 'absolute', top: 0, width: 32, height: 2, borderRadius: 2, background: c.ink }} />}
      <Icon name={icon} size={20} width={1.7} />
      {label}
    </div>
  )
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 74, background: c.paper, borderTop: `1px solid ${c.line}`, display: 'flex', fontFamily: sans }}>
      {item('today', 'home', 'Today')}
      {item('chat', 'chat', 'Chat')}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ marginTop: -22, width: 58, height: 58, borderRadius: 29, background: c.brand500, color: c.onBrand, display: 'grid', placeItems: 'center', boxShadow: '0 10px 24px -8px rgb(28 26 23 / .5)' }}>
          <Icon name="cap" size={24} width={1.8} />
        </div>
        <span style={{ fontSize: 10.5, fontWeight: 700, color: c.ink, marginTop: 4 }}>Grades</span>
      </div>
      {item('exams', 'timer', 'Exams')}
      {item('planner', 'calendar', 'Planner')}
    </div>
  )
}

/** A finger tap: a dot that presses in and a ring that spreads. */
export function Tap({ x, y, at }: { x: number; y: number; at: number }) {
  const frame = useCurrentFrame()
  const t = frame - at
  if (t < -8 || t > 18) return null
  const show = interpolate(t, [-8, -2, 6, 14], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const press = interpolate(t, [-2, 2, 6], [1, 0.8, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const ring = interpolate(t, [0, 14], [0.6, 2.2], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const ringOpacity = interpolate(t, [0, 14], [0.5, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return (
    <div style={{ position: 'absolute', left: x - 22, top: y - 22, width: 44, height: 44, pointerEvents: 'none', zIndex: 50 }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: 22, border: `3px solid ${c.ink}`, opacity: t >= 0 ? ringOpacity : 0, transform: `scale(${ring})` }} />
      <div style={{ position: 'absolute', inset: 4, borderRadius: 18, background: 'rgb(120 111 100 / 0.45)', border: '2px solid rgb(255 255 255 / 0.85)', opacity: show, transform: `scale(${press})` }} />
    </div>
  )
}

/** A phone: rounded frame, status bar, and the app inside at real size. */
export function Phone({ children, scale, style }: { children: ReactNode; scale: number; style?: CSSProperties }) {
  const bezel = 14
  return (
    <div style={{ width: (SCREEN_W + bezel * 2) * scale, height: (SCREEN_H + bezel * 2) * scale, ...style }}>
      <div
        style={{
          width: SCREEN_W + bezel * 2,
          height: SCREEN_H + bezel * 2,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          borderRadius: 62,
          background: '#16140f',
          padding: bezel,
          boxShadow: '0 50px 90px -40px rgb(28 26 23 / .55), 0 0 0 1.5px #3a352e inset',
        }}
      >
        <div style={{ width: SCREEN_W, height: SCREEN_H, borderRadius: 48, overflow: 'hidden', background: c.paper, position: 'relative', fontFamily: sans, color: c.ink }}>
          <div style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 30px', fontSize: 15, fontWeight: 700, background: c.paper }}>
            <span>9:41</span>
            <span style={{ width: 110, height: 30, borderRadius: 16, background: '#16140f', position: 'absolute', left: (SCREEN_W - 110) / 2, top: 8 }} />
            <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <span style={{ width: 17, height: 11, borderRadius: 3, border: `1.5px solid ${c.ink}` }} />
            </span>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

/** Big caption beside (or above) the phone. */
export function Caption({ step, title, sub, at = 0 }: { step?: string; title: string; sub?: string; at?: number }) {
  const frame = useCurrentFrame()
  const vertical = isVertical()
  return (
    <div style={{ fontFamily: sans, color: c.ink, maxWidth: vertical ? 900 : 640, textAlign: vertical ? 'center' : 'left' }}>
      {step && (
        <p style={{ fontSize: vertical ? 30 : 22, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase', color: c.brand400, opacity: fadeIn(frame, at), margin: 0 }}>{step}</p>
      )}
      <h2
        style={{
          fontFamily: display,
          fontWeight: 500,
          fontSize: vertical ? 92 : 84,
          lineHeight: 1.02,
          letterSpacing: '-0.025em',
          margin: '18px 0 0',
          opacity: fadeIn(frame, at + 4),
          transform: `translateY(${rise(frame, at + 4, 24)}px)`,
        }}
      >
        {title}
      </h2>
      {sub && (
        <p style={{ fontSize: vertical ? 38 : 30, lineHeight: 1.4, color: c.muted, margin: '22px 0 0', whiteSpace: 'pre-line', opacity: fadeIn(frame, at + 10), transform: `translateY(${rise(frame, at + 10, 16)}px)` }}>{sub}</p>
      )}
    </div>
  )
}

/** Caption + phone, side by side in 16:9, stacked in 9:16. Fades in and out with the scene. */
export function FeatureScene({ caption, phone, length }: { caption: ReactNode; phone: ReactNode; length: number }) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const vertical = isVertical()
  const enter = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 18 })
  const exit = interpolate(frame, [length - 10, length], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return (
    <AbsoluteFill style={{ background: c.paper, opacity: exit }}>
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: vertical ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: vertical ? 70 : 130,
          padding: vertical ? '150px 60px 0' : '0 150px',
        }}
      >
        <div style={{ flex: vertical ? 'none' : 1, display: 'flex', justifyContent: vertical ? 'center' : 'flex-start' }}>{caption}</div>
        <div style={{ transform: `translateY(${(1 - enter) * 80}px)`, opacity: enter }}>{phone}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

export const phoneScale = () => (isVertical() ? 1.45 : 1.06)

export const Card = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div style={{ background: c.surface, border: `1px solid ${c.line}`, borderRadius: 24, boxShadow: softShadow, ...style }}>{children}</div>
)

export const sec = (s: number) => Math.round(s * FPS)
