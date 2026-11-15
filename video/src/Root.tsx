import { AbsoluteFill, Audio, Composition, interpolate, Sequence, staticFile } from 'remotion'
import { ChatScene, EndCard, GradesScene, Hook, InstallScene, Loading, Problem, RequirementsScene } from './scenes'
import { c, FPS } from './theme'

type Sfx = { at: number; file: 'tap' | 'pop' | 'typing' | 'whoosh' | 'chime'; volume?: number }
interface Scene {
  id: string
  len: number
  el: (len: number) => React.ReactNode
  /** voiceover file in public/voiceover and the frame (inside the scene) it starts on */
  vo?: { file: string; at: number }
  /** sound effects, frames inside the scene; they match the taps in scenes.tsx */
  sfx?: Sfx[]
}

/** The storyboard: ~32 seconds. Scene lengths fit the voiceover; change one and everything after it moves. */
const scenes: Scene[] = [
  { id: 'loading', len: 60, el: (len) => <Loading length={len} /> },
  { id: 'hook', len: 86, el: (len) => <Hook length={len} />, vo: { file: 'vo-hook.mp3', at: 4 }, sfx: [{ at: 0, file: 'whoosh' }] },
  { id: 'problem', len: 140, el: (len) => <Problem length={len} />, vo: { file: 'vo-problem.mp3', at: 4 }, sfx: [{ at: 0, file: 'whoosh' }, { at: 74, file: 'pop', volume: 0.3 }] },
  {
    id: 'grades',
    len: 240,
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
    len: 116,
    el: (len) => <RequirementsScene length={len} />,
    vo: { file: 'vo-requirements.mp3', at: 4 },
    sfx: [{ at: 0, file: 'whoosh' }, { at: 34, file: 'tap' }, { at: 70, file: 'tap' }, { at: 73, file: 'pop', volume: 0.45 }],
  },
  { id: 'chat', len: 100, el: (len) => <ChatScene length={len} />, vo: { file: 'vo-chat.mp3', at: 6 }, sfx: [{ at: 0, file: 'whoosh' }, { at: 24, file: 'pop', volume: 0.25 }, { at: 46, file: 'pop', volume: 0.25 }, { at: 68, file: 'pop', volume: 0.25 }] },
  {
    id: 'install',
    len: 112,
    el: (len) => <InstallScene length={len} />,
    vo: { file: 'vo-install.mp3', at: 4 },
    sfx: [{ at: 0, file: 'whoosh' }, { at: 16, file: 'tap' }, { at: 42, file: 'tap' }, { at: 60, file: 'tap' }, { at: 84, file: 'pop', volume: 0.45 }],
  },
  { id: 'end', len: 110, el: () => <EndCard />, vo: { file: 'vo-end.mp3', at: 12 }, sfx: [{ at: 0, file: 'chime', volume: 0.5 }] },
]
const TOTAL = scenes.reduce((s, x) => s + x.len, 0)

function Demo() {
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
        const start = from
        from += s.len
        return (
          <Sequence key={s.id} name={s.id} from={start} durationInFrames={s.len}>
            {s.el(s.len)}
            {s.vo && (
              <Sequence from={s.vo.at} name={`voice: ${s.id}`}>
                <Audio src={staticFile(`voiceover/${s.vo.file}`)} volume={1} />
              </Sequence>
            )}
            {s.sfx?.map((x, i) => (
              <Sequence key={i} from={x.at} durationInFrames={70} name={`sfx: ${x.file}`}>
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
      <Composition id="DemoVideo" component={Demo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
      <Composition id="DemoVertical" component={Demo} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} />
    </>
  )
}
