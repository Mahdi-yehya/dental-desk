import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { c, display, easeInOut, easeOut, liftShadow, sans, TOOTH_PATH } from './theme'
import { AppHeader, BottomNav, Caption, Card, fadeIn, FeatureScene, Icon, isVertical, Phone, phoneScale, rise, Tap, Tooth } from './ui'

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const

/* ------------------------------------------------------------------ 1. Loading (the app's own) */
export function Loading({ length }: { length: number }) {
  const frame = useCurrentFrame()
  const letters = 'Dental Desk'.split('')
  const draw = interpolate(frame, [0, 33], [0, 1], { ...clamp, easing: easeInOut })
  const fill = interpolate(frame, [30, 42], [0, 0.18], clamp)
  const line = interpolate(frame, [27, 51], [0, 1], { ...clamp, easing: easeInOut })
  const leave = interpolate(frame, [length - 12, length], [0, 1], { ...clamp, easing: easeInOut })
  const pathLen = 330
  return (
    <AbsoluteFill style={{ background: c.paper, alignItems: 'center', justifyContent: 'center', opacity: 1 - leave, transform: `translateY(${-leave * 40}px)` }}>
      <svg width={128} height={154} viewBox="0 0 100 120">
        <path d={TOOTH_PATH} fill="none" stroke={c.brand500} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={pathLen} strokeDashoffset={pathLen * (1 - draw)} />
        <path d={TOOTH_PATH} fill={c.brand500} opacity={fill} />
      </svg>
      <div style={{ display: 'flex', marginTop: 44, fontFamily: display, fontSize: 104, letterSpacing: '-0.02em', color: c.ink }}>
        {letters.map((l, i) => {
          const s = 14 + i * 2.4
          return (
            <span key={i} style={{ opacity: fadeIn(frame, s, 15), transform: `translateY(${rise(frame, s, 28, 15)}px)`, filter: `blur(${interpolate(frame, [s, s + 15], [8, 0], clamp)}px)` }}>
              {l === ' ' ? ' ' : l}
            </span>
          )
        })}
      </div>
      <div style={{ marginTop: 36, height: 2, width: 200, background: c.brand300, transform: `scaleX(${line})`, transformOrigin: 'left' }} />
    </AbsoluteFill>
  )
}

/* ------------------------------------------------------------------ 2. Hook */
export function Hook({ length }: { length: number }) {
  const frame = useCurrentFrame()
  const vertical = isVertical()
  const out = interpolate(frame, [length - 10, length], [1, 0], clamp)
  const words = ['Know', 'what', 'you', 'need']
  return (
    <AbsoluteFill style={{ background: c.paper, alignItems: 'center', justifyContent: 'center', opacity: out, padding: 80 }}>
      <h1 style={{ fontFamily: display, fontWeight: 500, fontSize: vertical ? 150 : 150, lineHeight: 1, letterSpacing: '-0.03em', color: c.ink, textAlign: 'center', margin: 0, maxWidth: vertical ? 900 : 1500 }}>
        {words.map((w, i) => (
          <span key={w} style={{ display: 'inline-block', marginRight: '0.24em', opacity: fadeIn(frame, i * 4, 12), transform: `translateY(${rise(frame, i * 4, 40, 14)}px)` }}>
            {w}
          </span>
        ))}
        <br />
        <span style={{ display: 'inline-block', color: c.brand400, opacity: fadeIn(frame, 22, 14), transform: `translateY(${rise(frame, 22, 40, 16)}px)` }}>on the final.</span>
      </h1>
      <p style={{ fontFamily: sans, fontSize: vertical ? 40 : 34, color: c.muted, marginTop: 44, opacity: fadeIn(frame, 40), transform: `translateY(${rise(frame, 40)}px)` }}>
        An app for dentistry students.
      </p>
    </AbsoluteFill>
  )
}

/* ------------------------------------------------------------------ 3. Problem: everything scattered, then one desk */
export function Problem({ length }: { length: number }) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const vertical = isVertical()
  const out = interpolate(frame, [length - 10, length], [1, 0], clamp)
  const gather = spring({ frame: frame - 46, fps, config: { damping: 18, stiffness: 120 } })
  const chips = [
    { t: 'Marks in your notes app', x: vertical ? -180 : -520, y: vertical ? -330 : -210, r: -5 },
    { t: 'Requirements on paper', x: vertical ? 170 : 470, y: vertical ? -150 : -140, r: 4 },
    { t: 'Exam dates in 5 group chats', x: vertical ? -150 : -380, y: vertical ? 40 : 170, r: 3 },
    { t: 'Questions with no one to ask', x: vertical ? 160 : 450, y: vertical ? 230 : 210, r: -4 },
  ]
  return (
    <AbsoluteFill style={{ background: c.paper, alignItems: 'center', justifyContent: 'center', opacity: out, fontFamily: sans }}>
      {chips.map((ch, i) => {
        const s = i * 6
        const o = fadeIn(frame, s, 10) * (1 - gather)
        return (
          <div
            key={ch.t}
            style={{
              position: 'absolute',
              transform: `translate(${ch.x * (1 - gather)}px, ${ch.y * (1 - gather) + rise(frame, s, 30)}px) rotate(${ch.r * (1 - gather)}deg) scale(${1 - gather * 0.5})`,
              opacity: o,
              background: c.surface,
              border: `1.5px solid ${c.line}`,
              borderRadius: 999,
              padding: vertical ? '26px 40px' : '22px 36px',
              fontSize: vertical ? 40 : 34,
              fontWeight: 700,
              color: c.brand700,
              boxShadow: liftShadow,
              whiteSpace: 'nowrap',
            }}
          >
            {ch.t}
          </div>
        )
      })}
      <div style={{ textAlign: 'center', opacity: gather, transform: `scale(${0.85 + gather * 0.15})` }}>
        <div style={{ width: 120, height: 120, borderRadius: 34, background: c.brand500, display: 'grid', placeItems: 'center', margin: '0 auto' }}>
          <Tooth size={58} color={c.onBrand} />
        </div>
        <p style={{ fontFamily: display, fontSize: vertical ? 96 : 92, fontWeight: 500, letterSpacing: '-0.02em', color: c.ink, margin: '36px 0 0' }}>One desk for all of it.</p>
      </div>
    </AbsoluteFill>
  )
}

/* ------------------------------------------------------------------ 4. Grades: add a mark, watch it update, see what the final needs */
const MARK_KINDS = ['Quiz', 'Midterm', 'Final', 'Practical', 'Lab', 'Assignment']
const WEIGHTS = [10, 20, 25, 30, 40, 50]

export function GradesScene({ length }: { length: number }) {
  const frame = useCurrentFrame()
  const scale = phoneScale()
  // timeline (frames inside this scene)
  const T = { tapAdd: 30, sheetIn: 34, tapMidterm: 58, type: 72, tapWeight: 100, preview: 106, tapSave: 132, sheetOut: 136, count: 140, tapNeed: 182, need: 186 }

  const sheet = interpolate(frame, [T.sheetIn, T.sheetIn + 14, T.sheetOut, T.sheetOut + 12], [0, 1, 1, 0], { ...clamp, easing: easeOut })
  const typed = '27'.slice(0, Math.max(0, Math.min(2, Math.floor((frame - T.type) / 6) + 1)))
  const saved = frame >= T.count
  const pct = interpolate(frame, [T.count, T.count + 24], [83.3, 86.7], { ...clamp, easing: easeOut })
  const letter = pct >= 86 ? 'A-' : 'B+'
  const midtermIn = fadeIn(frame, T.count - 2, 10)
  const need = interpolate(frame, [T.need, T.need + 16], [0, 1], { ...clamp, easing: easeOut })
  const marks = [
    { n: 'Quiz 1', s: '16', m: '20', w: '10%' },
    { n: 'Quiz 2', s: '17', m: '20', w: '10%' },
    { n: 'Assignment', s: '8.5', m: '10', w: '10%' },
  ]

  const phone = (
    <Phone scale={scale}>
      <AppHeader />
      <div style={{ padding: '14px 18px 0', position: 'relative' }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: c.muted, margin: 0 }}>
          <Icon name="back" size={15} /> Grades
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
          <div>
            <p style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.14em', color: c.muted, margin: 0 }}>PHRM224 · YEAR 2</p>
            <p style={{ fontFamily: display, fontSize: 31, margin: '6px 0 0' }}>Pharmacology</p>
            <p style={{ fontSize: 12.5, color: c.muted, margin: '6px 0 0' }}>2 credits · {saved ? 60 : 30}% counted</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontFamily: display, fontSize: 46, lineHeight: 1, margin: 0, fontVariantNumeric: 'tabular-nums' }}>{pct.toFixed(1)}%</p>
            <span style={{ display: 'inline-block', marginTop: 8, borderRadius: 7, padding: '3px 8px', fontSize: 12, fontWeight: 800, background: letter === 'A-' ? c.brand500 : c.brand100, color: letter === 'A-' ? c.onBrand : c.brand700, transform: `scale(${letter === 'A-' ? interpolate(frame, [T.count + 16, T.count + 22, T.count + 30], [1, 1.25, 1], clamp) : 1})` }}>
              {letter}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', background: c.brand50, borderRadius: 16, padding: 4, marginTop: 16, fontSize: 13, fontWeight: 600 }}>
          {['Marks', 'Notes & files', 'Requirements'].map((t, i) => (
            <span key={t} style={{ flex: 1, textAlign: 'center', padding: '8px 0', borderRadius: 12, background: i === 0 ? c.surface : 'transparent', boxShadow: i === 0 ? '0 1px 3px rgb(0 0 0 / .08)' : 'none', color: i === 0 ? c.ink : c.muted }}>
              {t}
            </span>
          ))}
        </div>
        <p style={{ background: c.brand50, borderRadius: 14, padding: '10px 14px', fontSize: 13, fontWeight: 700, color: c.brand700, margin: '14px 0 0' }}>
          {saved ? '3.3% more to reach A' : '2.7% more to reach A-'}
        </p>
        <div style={{ marginTop: 12, height: 48, borderRadius: 16, background: c.brand500, color: c.onBrand, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 700, fontSize: 15, transform: `scale(${interpolate(frame, [T.tapAdd - 2, T.tapAdd + 2, T.tapAdd + 6], [1, 0.96, 1], clamp)})` }}>
          <Icon name="plus" size={18} /> Add a mark
        </div>
        {need === 0 ? (
          <Card style={{ marginTop: 12, overflow: 'hidden' }}>
            {[...marks, ...(saved ? [{ n: 'Midterm', s: '27', m: '30', w: '30%' }] : [])].map((m, i) => (
              <div key={m.n} style={{ display: 'flex', alignItems: 'center', padding: '12px 16px', borderTop: i ? `1px solid ${c.line}` : 'none', fontSize: 14, opacity: m.n === 'Midterm' ? midtermIn : 1, background: m.n === 'Midterm' ? `rgb(243 238 229 / ${1 - fadeIn(frame, T.count + 20, 20)})` : 'transparent' }}>
                <span style={{ flex: 1, fontWeight: 700 }}>{m.n}</span>
                <span style={{ fontWeight: 700 }}>
                  {m.s}
                  <span style={{ color: c.muted }}>/{m.m}</span>
                </span>
                <span style={{ width: 46, textAlign: 'right', fontSize: 11.5, fontWeight: 800, color: c.muted }}>{m.w}</span>
              </div>
            ))}
          </Card>
        ) : (
          <Card style={{ marginTop: 12, padding: '14px 16px', opacity: need, transform: `translateY(${(1 - need) * 16}px)` }}>
            <p style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14, margin: 0 }}>
              <Icon name="calc" size={16} /> What you need on the final
            </p>
            <p style={{ fontSize: 12, color: c.muted, margin: '6px 0 10px' }}>Final out of 100, worth 40% of the grade</p>
            {[
              ['A', '95'],
              ['B+', '77.5'],
              ['B', '70'],
              ['C', '45'],
            ].map(([l, n], i) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '8px 0', borderTop: `1px solid ${c.line}`, opacity: fadeIn(frame, T.need + 4 + i * 4, 10) }}>
                <span style={{ fontWeight: 800, fontSize: 15 }}>{l}</span>
                <span style={{ fontFamily: display, fontSize: 24 }}>
                  {n}
                  <span style={{ fontFamily: sans, fontSize: 12, fontWeight: 700, color: c.muted }}> / 100</span>
                </span>
              </div>
            ))}
          </Card>
        )}
        {need === 0 && saved && (
          <div style={{ marginTop: 12, height: 46, borderRadius: 16, border: `1px solid ${c.line}`, background: c.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 700, fontSize: 13.5, opacity: fadeIn(frame, T.count + 20) }}>
            <Icon name="calc" size={16} /> What do I need on the final?
          </div>
        )}
      </div>

      <BottomNav active="grades" />
      {/* the Add a mark sheet, over everything like in the app */}
      <div style={{ position: 'absolute', inset: 0, background: `rgb(28 26 23 / ${0.3 * sheet})`, opacity: sheet > 0 ? 1 : 0 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 650, background: c.surface, borderRadius: '28px 28px 0 0', padding: '22px 20px', transform: `translateY(${(1 - sheet) * 680}px)`, boxShadow: liftShadow }}>
        <p style={{ fontFamily: display, fontSize: 25, margin: 0 }}>Add a mark</p>
        <p style={{ fontSize: 13, color: c.muted, margin: '4px 0 18px' }}>
          Pharmacology <span style={{ fontFamily: 'monospace', fontSize: 11 }}>PHRM224</span>
        </p>
        <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: c.muted, margin: '0 0 9px' }}>WHAT WAS IT?</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {MARK_KINDS.map((k) => {
            const on = k === 'Midterm' && frame >= T.tapMidterm
            return (
              <span key={k} style={{ height: 36, padding: '0 13px', borderRadius: 12, display: 'flex', alignItems: 'center', fontSize: 13, fontWeight: 700, border: `1px solid ${on ? c.brand500 : c.line}`, background: on ? c.brand500 : c.surface, color: on ? c.onBrand : c.ink }}>
                {k}
              </span>
            )
          })}
        </div>
        <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: c.muted, margin: '20px 0 9px' }}>YOUR MARK</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, height: 64, borderRadius: 18, border: `1.5px solid ${frame >= T.type - 4 && frame < T.tapWeight ? c.brand400 : c.line}`, background: c.paper, display: 'grid', placeItems: 'center', fontFamily: display, fontSize: 36 }}>
            {typed || <span style={{ color: c.brand300 }}>18</span>}
          </div>
          <span style={{ fontSize: 13, fontWeight: 700, color: c.muted }}>out of</span>
          <div style={{ flex: 1, height: 64, borderRadius: 18, border: `1.5px solid ${c.line}`, background: c.paper, display: 'grid', placeItems: 'center', fontFamily: display, fontSize: 36 }}>{frame >= T.tapMidterm ? '30' : '20'}</div>
        </div>
        <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: c.muted, margin: '20px 0 9px' }}>
          WORTH <span style={{ letterSpacing: 0, fontWeight: 600 }}>of the course grade</span>
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {WEIGHTS.map((w) => {
            const on = w === 30 && frame >= T.tapWeight
            return (
              <span key={w} style={{ height: 36, padding: '0 13px', borderRadius: 12, display: 'flex', alignItems: 'center', fontSize: 13, fontWeight: 700, border: `1px solid ${on ? c.brand500 : c.line}`, background: on ? c.brand500 : c.surface, color: on ? c.onBrand : c.ink }}>
                {w}%
              </span>
            )
          })}
        </div>
        <div style={{ marginTop: 18, borderRadius: 18, background: c.brand500, color: c.onBrand, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: fadeIn(frame, T.preview, 8), transform: `translateY(${rise(frame, T.preview, 10, 8)}px)` }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>With this mark, Pharmacology</span>
          <span style={{ textAlign: 'right' }}>
            <span style={{ display: 'block', fontFamily: display, fontSize: 30, lineHeight: 1 }}>86.7%</span>
            <span style={{ fontSize: 12, fontWeight: 800, opacity: 0.8 }}>A-</span>
          </span>
        </div>
        <div style={{ marginTop: 14, height: 50, borderRadius: 16, background: c.brand500, color: c.onBrand, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 15, opacity: frame >= T.tapWeight ? 1 : 0.4 }}>Save Midterm</div>
      </div>

      <Tap x={195} y={377} at={T.tapAdd} />
      <Tap x={124} y={329} at={T.tapMidterm} />
      <Tap x={92} y={465} at={T.type - 4} />
      <Tap x={233} y={560} at={T.tapWeight} />
      <Tap x={195} y={753} at={T.tapSave} />
      <Tap x={195} y={632} at={T.tapNeed} />
    </Phone>
  )

  const second = frame >= T.tapNeed - 6
  return (
    <FeatureScene
      length={length}
      caption={
        second ? (
          <Caption key="b" step="01 · Grades" title="See exactly what the final needs." sub="For every letter, worked out from your marks." at={T.tapNeed - 6} />
        ) : (
          <Caption key="a" step="01 · Grades" title="Add a mark. Watch your grade move." sub="Weighted exactly like your course." />
        )
      }
      phone={phone}
    />
  )
}

/* ------------------------------------------------------------------ 5. Requirements */
export function RequirementsScene({ length }: { length: number }) {
  const frame = useCurrentFrame()
  const scale = phoneScale()
  const tap1 = 34
  const tap2 = 70
  const first = frame >= tap1 ? 4 : 3
  const secondDone = frame >= tap2
  const total = 9 + (frame >= tap1 ? 1 : 0) + (secondDone ? 1 : 0)
  const bar = (v: number, max: number, at: number) => interpolate(frame, [at, at + 14], [(v - 1) / max, v / max], { ...clamp, easing: easeOut })
  const toast = frame >= tap1 && frame < length - 6
  const toastText = secondDone ? 'Logged Class III composite · 5/5' : 'Logged Class II preparation · 4/5'
  const reqs = [
    { n: 'Class II amalgam preparation', d: first, t: 5, due: 'Due in 10 days', at: tap1 },
    { n: 'Class II amalgam restoration', d: 2, t: 5, due: '', at: -99 },
    { n: 'Class III composite restoration', d: secondDone ? 5 : 4, t: 5, due: 'Due in 4 days', at: tap2 },
  ]
  const phone = (
    <Phone scale={scale}>
      <AppHeader />
      <div style={{ padding: '14px 18px 0' }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: c.muted, margin: 0 }}>
          <Icon name="back" size={15} /> Grades
        </p>
        <p style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.14em', color: c.muted, margin: '12px 0 0' }}>OPER223 · YEAR 2</p>
        <p style={{ fontFamily: display, fontSize: 27, lineHeight: 1.1, margin: '6px 0 0' }}>Preclinical Operative Dentistry II</p>
        <div style={{ display: 'flex', background: c.brand50, borderRadius: 16, padding: 4, marginTop: 14, fontSize: 13, fontWeight: 600 }}>
          {['Marks', 'Notes & files', 'Requirements'].map((t, i) => (
            <span key={t} style={{ flex: 1, textAlign: 'center', padding: '8px 0', borderRadius: 12, background: i === 2 ? c.surface : 'transparent', boxShadow: i === 2 ? '0 1px 3px rgb(0 0 0 / .08)' : 'none', color: i === 2 ? c.ink : c.muted }}>
              {t}
            </span>
          ))}
        </div>
        <Card style={{ marginTop: 14, padding: '16px 18px' }}>
          <p style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.14em', color: c.muted, margin: 0 }}>OVERALL</p>
          <p style={{ fontFamily: display, fontSize: 30, margin: '4px 0 0' }}>
            {total} <span style={{ color: c.muted }}>of 15 done</span>
          </p>
          <div style={{ height: 8, borderRadius: 8, background: c.brand100, marginTop: 10, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(interpolate(frame, [tap1, tap1 + 14, tap2, tap2 + 14], [9, 10, 10, 11], { ...clamp, easing: easeOut }) / 15) * 100}%`, background: c.brand500, borderRadius: 8 }} />
          </div>
        </Card>
        <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
          {reqs.map((r) => {
            const done = r.d >= r.t
            const pop = done ? interpolate(frame, [r.at + 2, r.at + 8, r.at + 14], [0.4, 1.15, 1], clamp) : 1
            return (
              <Card key={r.n} style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: done ? c.muted : c.ink }}>{r.n}</span>
                    <span style={{ fontFamily: display, fontSize: 18 }}>
                      {r.d}
                      <span style={{ color: c.muted }}>/{r.t}</span>
                    </span>
                  </div>
                  <div style={{ height: 6, borderRadius: 6, background: c.brand100, marginTop: 8, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${bar(r.d, r.t, r.at) * 100}%`, background: c.brand500 }} />
                  </div>
                  <p style={{ fontSize: 11.5, fontWeight: 700, color: done ? c.muted : c.brand700, margin: '7px 0 0', height: 14 }}>{done ? 'All done' : r.due}</p>
                </div>
                {done ? (
                  <span style={{ width: 46, height: 46, borderRadius: 15, background: c.brand500, color: c.onBrand, display: 'grid', placeItems: 'center', transform: `scale(${pop})` }}>
                    <Icon name="check" size={20} width={2.5} />
                  </span>
                ) : (
                  <span style={{ height: 46, padding: '0 15px', borderRadius: 15, border: `1px solid ${c.brand300}`, background: c.brand50, display: 'grid', placeItems: 'center', fontFamily: display, fontSize: 18, color: c.brand700 }}>+1</span>
                )}
              </Card>
            )
          })}
        </div>
      </div>
      {toast && (
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 90, background: c.ink, color: c.paper, borderRadius: 16, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, opacity: fadeIn(frame, frame >= tap2 ? tap2 : tap1, 6) }}>
          {toastText}
          <span style={{ fontWeight: 800, color: c.brand300 }}>Undo</span>
        </div>
      )}
      <BottomNav active="grades" />
      <Tap x={338} y={455} at={tap1} />
      <Tap x={338} y={652} at={tap2} />
    </Phone>
  )
  return <FeatureScene length={length} caption={<Caption step="02 · Requirements" title="Tick off every preclinic case." sub="See what’s left, and what’s due this week." />} phone={phone} />
}

/* ------------------------------------------------------------------ 6. Chat */
export function ChatScene({ length }: { length: number }) {
  const frame = useCurrentFrame()
  const scale = phoneScale()
  const replies = [
    { who: 'Nour', text: 'Yes! Dr. said slides 12 to 30.', at: 30 },
    { who: 'Karim', text: 'Also the max doses of local anesthetics.', at: 58 },
    { who: 'A classmate', text: 'Thank you, that saves me a whole night.', at: 86 },
  ]
  const phone = (
    <Phone scale={scale}>
      <AppHeader />
      <div style={{ padding: '14px 18px 0' }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: c.muted, margin: 0 }}>
          <Icon name="back" size={15} /> Chat
        </p>
        <p style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: c.brand400, margin: '12px 0 0' }}>PHRM224</p>
        <p style={{ fontFamily: display, fontSize: 30, margin: '4px 0 0' }}>Pharmacology</p>
        <div style={{ display: 'flex', background: c.brand50, borderRadius: 16, padding: 4, marginTop: 14, fontSize: 13, fontWeight: 600 }}>
          {['Questions', 'Live chat'].map((t, i) => (
            <span key={t} style={{ flex: 1, textAlign: 'center', padding: '8px 0', borderRadius: 12, background: i === 0 ? c.surface : 'transparent', boxShadow: i === 0 ? '0 1px 3px rgb(0 0 0 / .08)' : 'none', color: i === 0 ? c.ink : c.muted }}>
              {t}
            </span>
          ))}
        </div>
        <Card style={{ marginTop: 14, padding: '16px 18px' }}>
          <p style={{ fontSize: 12, color: c.muted, margin: 0 }}>A classmate · 12 min ago</p>
          <p style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.35, margin: '6px 0 0' }}>Is the antibiotics lecture coming in the midterm?</p>
          <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: c.muted, margin: '10px 0 0' }}>
            <Icon name="reply" size={14} /> {replies.filter((r) => frame >= r.at).length} replies
          </p>
        </Card>
        <div style={{ display: 'grid', gap: 10, marginTop: 12, paddingLeft: 14, borderLeft: `2px solid ${c.line}` }}>
          {replies.map((r) => (
            <div key={r.who} style={{ opacity: fadeIn(frame, r.at, 10), transform: `translateY(${rise(frame, r.at, 18, 12)}px)`, background: c.surface, border: `1px solid ${c.line}`, borderRadius: 18, padding: '11px 14px' }}>
              <p style={{ fontSize: 12, fontWeight: 800, margin: 0 }}>{r.who}</p>
              <p style={{ fontSize: 14, lineHeight: 1.4, margin: '3px 0 0' }}>{r.text}</p>
            </div>
          ))}
        </div>
      </div>
      <BottomNav active="chat" />
    </Phone>
  )
  return <FeatureScene length={length} caption={<Caption step="03 · Chat" title="Ask your class." sub="A question board and live chat for every course." />} phone={phone} />
}

/* ------------------------------------------------------------------ 7. End card */
export function EndCard() {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const vertical = isVertical()
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 140 } })
  return (
    <AbsoluteFill style={{ background: c.brand500, color: c.paper, alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: sans, opacity: fadeIn(frame, 0, 8) }}>
      <div style={{ width: 170, height: 170, borderRadius: 50, background: c.paper, display: 'grid', placeItems: 'center', transform: `scale(${pop})` }}>
        <Tooth size={84} color={c.brand500} stroke={8} />
      </div>
      <p style={{ fontFamily: display, fontSize: vertical ? 112 : 120, fontWeight: 500, letterSpacing: '-0.02em', margin: '46px 0 0', opacity: fadeIn(frame, 8), transform: `translateY(${rise(frame, 8, 24)}px)` }}>Dental Desk</p>
      <p style={{ fontSize: vertical ? 40 : 36, fontWeight: 600, color: '#d9d0c3', margin: '18px 0 0', opacity: fadeIn(frame, 14), transform: `translateY(${rise(frame, 14)}px)` }}>
        Grades, requirements, exams and your class chat.
      </p>
      <div style={{ marginTop: 56, background: c.paper, color: c.brand500, borderRadius: 999, padding: vertical ? '30px 64px' : '26px 60px', fontSize: vertical ? 50 : 46, fontWeight: 800, opacity: fadeIn(frame, 22), transform: `scale(${0.9 + fadeIn(frame, 22) * 0.1})` }}>
        thedentaldesk.app
      </div>
      <p style={{ fontSize: vertical ? 30 : 26, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: c.brand400, margin: '30px 0 0', opacity: fadeIn(frame, 30) }}>Try it free · for dentistry students</p>
    </AbsoluteFill>
  )
}
