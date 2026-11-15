// Lebanese voiceover with Gemini text-to-speech, which follows spoken style instructions.
// The key is read from video/.env (GEMINI_API_KEY=...) and never printed.
//
//   node scripts/gemini-voice.mjs --models               list the TTS models this key can use
//   node scripts/gemini-voice.mjs --samples              one line in a few voices → marketing/video/lebanese-samples/
//   node scripts/gemini-voice.mjs --voice Puck           all 7 lines (audio.json voiceover_lb) → public/voiceover-lb/*.wav
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const env = existsSync(join(root, '.env')) ? readFileSync(join(root, '.env'), 'utf8') : ''
const key = env.match(/^\s*GEMINI_API_KEY\s*=\s*"?([^"\s]+)"?\s*$/m)?.[1]
if (!key) {
  console.error('No GEMINI_API_KEY in video/.env')
  process.exit(1)
}
const api = 'https://generativelanguage.googleapis.com/v1beta'
const plan = JSON.parse(readFileSync(join(root, 'audio.json'), 'utf8'))
const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined)

/** How the line should sound. Gemini reads this as a direction, not as text to say. */
const STYLE = 'احكي هالجملة بالعربي، باللهجة اللبنانية البيروتية، بشكل عفوي ومرح متل طالب جامعة عم يحكي مع رفقاتو. ما تترجم ولا كلمة. الكلمات الإنكليزية قولها متل ما هي بالإنكليزي:'

async function models() {
  const r = await fetch(`${api}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } })
  if (!r.ok) throw new Error(`models → ${r.status} ${(await r.text()).slice(0, 200)}`)
  return (await r.json()).models.map((m) => m.name.replace('models/', '')).filter((n) => /tts/i.test(n))
}

/** Gemini returns raw 24 kHz 16-bit mono PCM; wrap it in a WAV header. */
function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8)
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}

async function speak(model, voice, text) {
  const body = {
    contents: [{ parts: [{ text: `${STYLE} ${text}` }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
  }
  let r
  // the free tier allows only a few requests a minute: wait and retry when it says so
  for (let attempt = 0; ; attempt++) {
    r = await fetch(`${api}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (r.status !== 429 || attempt >= 5) break
    console.log('  rate limit, waiting 35s…')
    await new Promise((res) => setTimeout(res, 35_000))
  }
  if (!r.ok) throw new Error(`${model} → ${r.status} ${(await r.text()).slice(0, 300)}`)
  const data = (await r.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data
  if (!data) throw new Error('no audio in the answer')
  return wav(Buffer.from(data, 'base64'))
}

const tts = await models()
if (process.argv.includes('--models')) {
  console.log(tts.join('\n') || 'no TTS models available to this key')
  process.exit(0)
}
// prefer a Flash TTS model, newest first
const model = arg('--model') ?? tts.filter((m) => /flash/i.test(m)).sort().reverse()[0] ?? tts[0]
if (!model) throw new Error('no TTS model available to this key')
console.log('model:', model)

if (process.argv.includes('--samples')) {
  const out = join(root, '..', 'marketing', 'video', 'lebanese-samples')
  mkdirSync(out, { recursive: true })
  const line = `${plan.voiceover_lb[0].text} ${plan.voiceover_lb[2].text}`
  // a mix of brighter and calmer voices, men and women
  const voices = arg('--samples-voices')?.split(',') ?? ['Puck', 'Kore', 'Aoede', 'Charon', 'Leda', 'Fenrir']
  for (const v of voices) {
    writeFileSync(join(out, `gemini-${v}.wav`), await speak(model, v, line))
    console.log('made sample', v)
  }
  process.exit(0)
}

const voice = arg('--voice')
if (!voice) throw new Error('say which voice: --voice Puck')
const dir = join(root, 'public', 'voiceover-lb')
// --only end,problem redoes just those scenes; otherwise every line is made fresh
const only = arg('--only')?.split(',')
if (!only) rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
for (const line of plan.voiceover_lb.filter((l) => !only || only.includes(l.scene))) {
  const file = line.file.replace(/\.mp3$/, '.wav')
  // Gemini sometimes says more than the line (e.g. reads the direction too): judge by length and retry
  const maxSeconds = line.text.length * 0.11 + 1.2
  for (let attempt = 1; ; attempt++) {
    const audio = await speak(model, voice, line.text)
    const seconds = (audio.length - 44) / 48000
    if (seconds <= maxSeconds || attempt >= 4) {
      writeFileSync(join(dir, file), audio)
      console.log(`made ${file} (${seconds.toFixed(1)}s${seconds > maxSeconds ? ', STILL TOO LONG' : ''})`)
      break
    }
    console.log(`  ${file} came out ${seconds.toFixed(1)}s (max ${maxSeconds.toFixed(1)}s), trying again`)
  }
}
