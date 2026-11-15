import { AbsoluteFill, Composition, Sequence } from 'remotion'
import { ChatScene, EndCard, GradesScene, Hook, InstallScene, Loading, Problem, RequirementsScene } from './scenes'
import { c, FPS } from './theme'

/** The storyboard: ~31 seconds. Change a length here and everything after it moves. */
const scenes = [
  { id: 'loading', len: 70, el: (len: number) => <Loading length={len} /> },
  { id: 'hook', len: 78, el: (len: number) => <Hook length={len} /> },
  { id: 'problem', len: 74, el: (len: number) => <Problem length={len} /> },
  { id: 'grades', len: 252, el: (len: number) => <GradesScene length={len} /> },
  { id: 'requirements', len: 116, el: (len: number) => <RequirementsScene length={len} /> },
  { id: 'chat', len: 126, el: (len: number) => <ChatScene length={len} /> },
  { id: 'install', len: 112, el: (len: number) => <InstallScene length={len} /> },
  { id: 'end', len: 110, el: () => <EndCard /> },
]
const TOTAL = scenes.reduce((s, x) => s + x.len, 0)

function Demo() {
  let from = 0
  return (
    <AbsoluteFill style={{ background: c.paper }}>
      {scenes.map((s) => {
        const seq = (
          <Sequence key={s.id} name={s.id} from={from} durationInFrames={s.len}>
            {s.el(s.len)}
          </Sequence>
        )
        from += s.len
        return seq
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
