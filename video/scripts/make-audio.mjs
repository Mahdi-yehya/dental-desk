// Generates the voiceover and sound effects from audio.json with ElevenLabs, into public/.
// The key is read from video/.env (ELEVENLABS_API_KEY=...) and never printed.
// Files that already exist are skipped, so re-running only spends credits on what's new or deleted.
//
//   node scripts/make-audio.mjs            make everything that's missing
//   node scripts/make-audio.mjs --voices   list the voices this account can use
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const env = existsSync(join(root, '.env')) ? readFileSync(join(root, '.env'), 'utf8') : ''
const key = env.match(/^\s*ELEVENLABS_API_KEY\s*=\s*"?([^"\s]+)"?\s*$/m)?.[1]
if (!key) {
  console.error('No ELEVENLABS_API_KEY in video/.env')
  process.exit(1)
}
const api = 'https://api.elevenlabs.io'
const headers = { 'xi-api-key': key, 'Content-Type': 'application/json' }
const plan = JSON.parse(readFileSync(join(root, 'audio.json'), 'utf8'))

async function call(path, body) {
  const res = await fetch(api + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined })
  if (!res.ok) throw new Error(`${path} → ${res.status} ${(await res.text()).slice(0, 300)}`)
  return res
}

if (process.argv.includes('--voices')) {
  const { voices } = await (await call('/v1/voices')).json()
  for (const v of voices) console.log(`${v.voice_id}  ${v.name}  (${v.labels?.gender ?? ''} ${v.labels?.accent ?? ''} ${v.labels?.description ?? ''})`)
  process.exit(0)
}

let spent = 0
async function save(folder, file, make) {
  const out = join(root, 'public', folder, file)
  if (existsSync(out)) return console.log(`skip  ${folder}/${file} (already made)`)
  mkdirSync(dirname(out), { recursive: true })
  const res = await make()
  writeFileSync(out, Buffer.from(await res.arrayBuffer()))
  console.log(`made  ${folder}/${file}`)
}

for (const line of plan.voiceover) {
  await save('voiceover', line.file, () => {
    spent += line.text.length
    return call(`/v1/text-to-speech/${plan.voice.id}?output_format=mp3_44100_128`, {
      text: line.text,
      model_id: plan.voice.model,
      voice_settings: plan.voice.settings,
    })
  })
}
for (const s of plan.sfx) {
  await save('sfx', s.file, () => {
    spent += Math.ceil(s.seconds * 40)
    return call('/v1/sound-generation?output_format=mp3_44100_128', {
      text: s.text,
      duration_seconds: s.seconds,
      prompt_influence: 0.5,
      ...(s.loop ? { loop: true } : {}),
    })
  })
}
console.log(`about ${spent} credits used this run`)
