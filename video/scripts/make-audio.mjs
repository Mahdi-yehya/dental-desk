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

// search ElevenLabs' public voice library, e.g. --library "lebanese"
const libAt = process.argv.indexOf('--library')
if (libAt > -1) {
  const q = new URLSearchParams({ page_size: '40', language: 'ar', search: process.argv[libAt + 1] ?? '' })
  const { voices } = await (await call(`/v1/shared-voices?${q}`)).json()
  for (const v of voices) console.log(`${v.public_owner_id} ${v.voice_id}  ${v.name} | ${v.gender} ${v.age ?? ''} | accent: ${v.accent} | ${v.use_case ?? ''} | used ${v.cloned_by_count ?? 0}x | ${(v.description ?? '').slice(0, 80)}`)
  process.exit(0)
}
// add a library voice to this account: --add <public_owner_id> <voice_id> <name>
const addAt = process.argv.indexOf('--add')
if (addAt > -1) {
  const [owner, id, name] = process.argv.slice(addAt + 1)
  const r = await (await call(`/v1/voices/add/${owner}/${id}`, { new_name: name })).json()
  console.log('added as', r.voice_id)
  process.exit(0)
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

// --lang lb makes the Lebanese voiceover (into public/voiceover-lb) instead of the English one
const lb = process.argv.includes('--lang') && process.argv[process.argv.indexOf('--lang') + 1] === 'lb'
const voice = lb ? plan.voice_lb : plan.voice
const lines = lb ? plan.voiceover_lb : plan.voiceover
if (!voice.id) {
  console.error('No voice id for this language in audio.json')
  process.exit(1)
}
for (const line of lines) {
  await save(lb ? 'voiceover-lb' : 'voiceover', line.file, () => {
    spent += line.text.length
    return call(`/v1/text-to-speech/${voice.id}?output_format=mp3_44100_128`, {
      text: line.text,
      model_id: voice.model,
      voice_settings: voice.settings,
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
