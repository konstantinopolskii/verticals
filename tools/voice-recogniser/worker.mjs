/* A speech recogniser for Vertical's voice comments (docs/design/comments-kit.md), on your own Cloudflare account:
   Whisper on Workers AI. One route: POST /?lang=ru|en|auto with `Authorization: Bearer <your key>` and a record as the
   body (audio/wav, audio/webm, audio/mp4 or audio/ogg, at most 10 MB), answered with {"text", "lang", "dur"}.

   From this folder, with Node installed:

     npx wrangler deploy                  # signs in to your Cloudflare account the first time
     npx wrangler secret put VOICE_KEY    # paste a long random key, for example from `openssl rand -hex 32`

   Then put the Worker's address and the same key into `stt.env` in Vertical's data folder:

     VERTICALS_STT_URL=https://vertical-voice.<your subdomain>.workers.dev/
     VERTICALS_STT_KEY=<the key>

   Workers AI bills by use; see Cloudflare's pricing for Whisper. Nothing here is shared: the key and the account are yours. */

const MODEL = '@cf/openai/whisper-large-v3-turbo'
const MAX_BYTES = 10_000_000
const LANGS = new Set(['ru', 'en', 'auto'])

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

/** The key, compared in constant time. */
function keyMatches(header, key) {
  if (!key || !header || !header.startsWith('Bearer ')) return false
  const given = new TextEncoder().encode(header.slice(7))
  const wanted = new TextEncoder().encode(key)
  if (given.byteLength !== wanted.byteLength) return false
  return crypto.subtle.timingSafeEqual(given, wanted)
}

/** Base64 of the record, as Workers AI's Whisper takes it, a piece at a time. */
function base64(bytes) {
  let out = ''
  for (let at = 0; at < bytes.length; at += 0x8000) out += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(out)
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return json({ error: 'POST a record' }, 405)
    if (!keyMatches(request.headers.get('Authorization'), env.VOICE_KEY)) return json({ error: 'wrong or missing key' }, 401)
    const lang = new URL(request.url).searchParams.get('lang') || 'auto'
    if (!LANGS.has(lang)) return json({ error: 'lang is ru, en or auto' }, 400)
    const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase()
    if (!type.startsWith('audio/')) return json({ error: 'the body is not audio' }, 415)
    const bytes = new Uint8Array(await request.arrayBuffer())
    if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) return json({ error: 'the record is empty or over 10 MB' }, 413)
    try {
      const out = await env.AI.run(MODEL, {
        audio: base64(bytes),
        task: 'transcribe',
        vad_filter: true,
        ...(lang === 'auto' ? {} : { language: lang }),
      })
      const info = out.transcription_info || {}
      return json({ text: String(out.text || '').trim(), lang: info.language || lang, dur: info.duration || 0 })
    } catch {
      return json({ error: 'the recogniser failed' }, 502)
    }
  },
}
