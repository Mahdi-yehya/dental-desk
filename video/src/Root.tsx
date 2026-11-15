import { AbsoluteFill, Audio, Composition, interpolate, Sequence, staticFile } from 'remotion'
import { ChatScene, EndCard, GradesScene, Hook, InstallScene, Loading, Problem, RequirementsScene } from './scenes'
import { c, FPS } from './theme'

type Sfx = { at: number | ((len: number) => number); file: 'tap' | 'pop' | 'typing' | 'whoosh' | 'chime'; volume?: number }
type Lang = 'en' | 'lb'
interface Scene {
  id: string
  /** frames, per voiceover language (Lebanese lines run longer) */
  len: Record<Lang, number>
  el: (len: number) => React.ReactNode
  /** voiceover file in public/voiceover and the frame (inside the scene) it starts on */
  vo?: { file: string; at: number }
  /** sound effects, frames inside the scene; they match the taps in scenes.tsx */
  sfx?: Sfx[]
}

/** The storyboard: ~32s in English, ~36s in Lebanese. Scene lengths fit each voiceover; change one and everything after it moves. */
const scenes: Scene[] = [
  { id: 'loading', len: { en: 60, lb: 60 }, el: (len) => <Loading length={len} /> },
  { id: 'hook', len: { en: 86, lb: 91 }, el: (len) => <Hook length={len} />, vo: { file: 'vo-hook.mp3', at: 4 }, sfx: [{ at: 0, file: 'whoosh' }] },
  { id: 'problem', len: { en: 140, lb: 197 }, el: (len) => <Problem length={len} />, vo: { file: 'vo-problem.mp3', at: 4 }, sfx: [{ at: 0, file: 'whoosh' }, { at: (len) => len - 66, file: 'pop', volume: 0.3 }] },
  {
    id: 'grades',
    len: { en: 240, lb: 240 },
    el: (len) => <GradesScene length={len} />,
    vo: { file: 'vo-grades.mp3', at: 6 },
    sfx: [
      { at: 0, file: 'whoosh' },
      { at: 30, file: 'tap' },
      { at: 58, file: 'tap' },
      { at: 70, file: 'typing' },
      { at: 100, file: 'tap' },
      { at: 132, file: 'tap' },
      { at: 156, file: 'pop', volume: 0.45 },
      { at: 182, file: 'tap' },
    ],
  },
  {
    id: 'requirements',
    len: { en: 116, lb: 142 },
    el: (len) => <RequirementsScene length={len} />,
    vo: { file: 'vo-requirements.mp3', at: 4 },
    sfx: [{ at: 0, file: 'whoosh' }, { at: 34, file: 'tap' }, { at: 70, file: 'tap' }, { at: 73, file: 'pop', volume: 0.45 }],
  },
  { id: 'chat', len: { en: 100, lb: 100 }, el: (len) => <ChatScene length={len} />, vo: { file: 'vo-chat.mp3', at: 6 }, sfx: [{ at: 0, file: 'whoosh' }, { at: 24, file: 'pop', volume: 0.25 }, { at: 46, file: 'pop', volume: 0.25 }, { at: 68, file: 'pop', volume: 0.25 }] },
  {
    id: 'install',
    len: { en: 112, lb: 112 },
    el: (len) => <InstallScene length={len} />,
    vo: { file: 'vo-install.mp3', at: 4 },
    sfx: [{ at: 0, file: 'whoosh' }, { at: 16, file: 'tap' }, { at: 42, file: 'tap' }, { at: 60, file: 'tap' }, { at: 84, file: 'pop', volume: 0.45 }],
  },
  { id: 'end', len: { en: 110, lb: 140 }, el: () => <EndCard />, vo: { file: 'vo-end.mp3', at: 12 }, sfx: [{ at: 0, file: 'chime', volume: 0.5 }] },
]
const total = (lang: Lang) => scenes.reduce((s, x) => s + x.len[lang], 0)

function Demo({ lang }: { lang: Lang }) {
  const TOTAL = total(lang)
  let from = 0
  return (
    <AbsoluteFill style={{ background: c.paper }}>
      {/* quiet music under everything, fading in and out */}
      <Audio
        src={staticFile('sfx/bed.mp3')}
        loop
        volume={(f) => interpolate(f, [0, 20, TOTAL - 40, TOTAL], [0, 0.12, 0.12, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
      />
      {scenes.map((s) => {
        const len = s.len[lang]
        const start = from
        from += len
        return (
          <Sequence key={s.id} name={s.id} from={start} durationInFrames={len}>
            {s.el(len)}
            {s.vo && (
              <Sequence from={s.vo.at} name={`voice: ${s.id}`}>
                <Audio src={staticFile(`${lang === 'lb' ? 'voiceover-lb' : 'voiceover'}/${s.vo.file}`)} volume={1} />
              </Sequence>
            )}
            {s.sfx?.map((x, i) => (
              <Sequence key={i} from={typeof x.at === 'function' ? x.at(len) : x.at} durationInFrames={70} name={`sfx: ${x.file}`}>
                <Audio src={staticFile(`sfx/${x.file}.mp3`)} volume={x.volume ?? 0.35} />
              </Sequence>
            ))}
          </Sequence>
        )
      })}
    </AbsoluteFill>
  )
}

export function Root() {
  return (
    <>
      <Composition id="DemoVideo" component={Demo} defaultProps={{ lang: 'en' as Lang }} durationInFrames={total('en')} fps={FPS} width={1920} height={1080} />
      <Composition id="DemoVertical" component={Demo} defaultProps={{ lang: 'en' as Lang }} durationInFrames={total('en')} fps={FPS} width={1080} height={1920} />
      <Composition id="DemoVideoLB" component={Demo} defaultProps={{ lang: 'lb' as Lang }} durationInFrames={total('lb')} fps={FPS} width={1920} height={1080} />
      <Composition id="DemoVerticalLB" component={Demo} defaultProps={{ lang: 'lb' as Lang }} durationInFrames={total('lb')} fps={FPS} width={1080} height={1920} />
    </>
  )
}
