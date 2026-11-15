/**
 * The theme switch's "venom" transition: a glossy goo bursts out of the button, sends tendrils
 * across the screen, swallows it, and the new theme is switched underneath before the goo melts away.
 * Drawn as one SVG path per frame (cheap enough for phones). Skipped when the phone asks for less motion.
 */

const SPREAD_MS = 850
const FADE_MS = 360
const POINTS = 160

interface Tendril {
  angle: number
  width: number
  /** how far ahead of the body it reaches, as a share of the screen */
  reach: number
  /** 0–1: when it starts shooting out */
  delay: number
}

let running = false

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeIn = (t: number) => t * t * (3 - 2 * t) * t
const clamp = (t: number) => Math.max(0, Math.min(1, t))

/** The goo's outline for this moment, as a smooth closed path. */
function outline(x: number, y: number, body: number, t: number, tendrils: Tendril[], seed: number) {
  const pts: [number, number][] = []
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2
    // the edge wobbles like something alive
    const wobble = 1 + 0.06 * Math.sin(3 * a + 7 * t + seed) + 0.035 * Math.sin(7 * a - 11 * t + seed * 2) + 0.02 * Math.sin(13 * a + 5 * t)
    let r = body * wobble
    for (const k of tendrils) {
      let d = Math.abs(a - k.angle)
      if (d > Math.PI) d = Math.PI * 2 - d
      const grow = easeOut(clamp((t - k.delay) / 0.55))
      // a narrow neck that swells into a rounded tip
      r += k.reach * grow * Math.exp(-((d / k.width) ** 2))
    }
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r])
  }
  // Catmull-Rom through the points, as cubic curves
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < POINTS; i++) {
    const p0 = pts[(i - 1 + POINTS) % POINTS]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % POINTS]
    const p3 = pts[(i + 2) % POINTS]
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return `${d}Z`
}

const reducedMotion = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/**
 * Covers the screen from (x, y) in the new theme's colour, calls `swap` when it's fully covered,
 * then melts away. `toDark` picks the goo's look.
 */
export function venom(x: number, y: number, toDark: boolean, swap: () => void) {
  if (running) return
  if (reducedMotion() || typeof document === 'undefined') {
    swap()
    return
  }
  running = true
  const w = window.innerWidth
  const h = window.innerHeight
  // far enough to cover the furthest corner, with the wobble
  const full = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.25
  const seed = Math.random() * 10
  const tendrils: Tendril[] = Array.from({ length: 9 }, (_, i) => ({
    angle: (i / 9) * Math.PI * 2 + (Math.random() - 0.5) * 0.6,
    width: 0.07 + Math.random() * 0.1,
    reach: full * (0.25 + Math.random() * 0.4),
    delay: Math.random() * 0.25,
  }))

  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('width', String(w))
  svg.setAttribute('height', String(h))
  Object.assign(svg.style, { position: 'fixed', inset: '0', zIndex: '200', pointerEvents: 'auto', transition: `opacity ${FADE_MS}ms ease` })

  // a glossy body: lighter near where it came from, deeper at the edges, with a thin sheen on the rim
  const defs = document.createElementNS(ns, 'defs')
  const grad = document.createElementNS(ns, 'radialGradient')
  grad.id = 'venom-fill'
  grad.setAttribute('gradientUnits', 'userSpaceOnUse')
  grad.setAttribute('cx', String(x))
  grad.setAttribute('cy', String(y))
  grad.setAttribute('r', String(full))
  const stops = toDark
    ? [
        ['0', '#2a2724'],
        ['0.55', '#141311'],
        ['1', '#0a0908'],
      ]
    : [
        ['0', '#fffdf8'],
        ['0.6', '#f7f3ec'],
        ['1', '#efe8dc'],
      ]
  for (const [offset, color] of stops) {
    const s = document.createElementNS(ns, 'stop')
    s.setAttribute('offset', offset)
    s.setAttribute('stop-color', color)
    grad.appendChild(s)
  }
  defs.appendChild(grad)
  svg.appendChild(defs)

  const path = document.createElementNS(ns, 'path')
  path.setAttribute('fill', 'url(#venom-fill)')
  path.setAttribute('stroke', toDark ? 'rgba(255,253,248,0.14)' : 'rgba(28,26,23,0.12)')
  path.setAttribute('stroke-width', '1.5')
  svg.appendChild(path)
  document.body.appendChild(svg)

  const start = performance.now()
  let swapped = false
  const frame = (now: number) => {
    const t = clamp((now - start) / SPREAD_MS)
    // the tendrils shoot out first; the body follows and swallows everything
    const body = 18 + full * easeIn(t)
    path.setAttribute('d', outline(x, y, body, t, tendrils, seed))
    if (t < 1) {
      requestAnimationFrame(frame)
      return
    }
    if (!swapped) {
      swapped = true
      swap()
      // give the new theme a frame to paint, then melt away
      requestAnimationFrame(() => {
        svg.style.opacity = '0'
        setTimeout(() => {
          svg.remove()
          running = false
        }, FADE_MS + 40)
      })
    }
  }
  requestAnimationFrame(frame)
}
