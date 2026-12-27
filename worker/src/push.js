// Notifications on the owner's phone, as in RFC 8291 (encryption) and RFC 8292 (who sends it). Needs only Web Crypto.
const utf = new TextEncoder()
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
export const to64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
export const from64 = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' }

/** A pair of keys that belongs to this server. The public one goes to the browser. */
export async function newKeys() {
  const pair = await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify'])
  return { open: to64(await crypto.subtle.exportKey('raw', pair.publicKey)), secret: await crypto.subtle.exportKey('jwk', pair.privateKey) }
}

async function derive(secret, salt, info, length) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

/** Only the browser with the other half of `p256dh` can read the result. */
export async function encrypt(text, { p256dh, auth }) {
  const theirs = from64(p256dh), pair = await crypto.subtle.generateKey(EC, true, ['deriveBits']), ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, EC, false, []) }, pair.privateKey, 256))
  const secret = await derive(shared, from64(auth), join(utf.encode('WebPush: info\0'), theirs, ours), 32), salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', await derive(secret, salt, utf.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const iv = await derive(secret, salt, utf.encode('Content-Encoding: nonce\0'), 12)
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(utf.encode(text), new Uint8Array([2])))) // 2 marks the last record
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, sealed)
}

async function passport(endpoint, keys, subject, now) {
  const part = (o) => to64(utf.encode(JSON.stringify(o)))
  const said = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`
  const key = await crypto.subtle.importKey('jwk', keys.secret, SIGN, false, ['sign'])
  return `vapid t=${said}.${to64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf.encode(said)))}, k=${keys.open}`
}

/** Returns "sent", "gone" when the browser does not want it any more, or "failed". */
export async function push(to, message, keys, subject, now = Date.now()) {
  try {
    const reply = await fetch(to.endpoint, { method: 'POST', headers: { Authorization: await passport(to.endpoint, keys, subject, now), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '14400', Urgency: 'high' }, body: await encrypt(JSON.stringify(message), to), signal: AbortSignal.timeout(10_000) })
    if (reply.ok) return 'sent'
    console.error('Push answered', reply.status)
    return reply.status === 404 || reply.status === 410 ? 'gone' : 'failed'
  } catch (e) { console.error('Push:', e.message); return 'failed' }
}

/** Returns what a browser gave as its address, or null. */
export function readPush(b, plain = false) {
  const s = { endpoint: String(b?.endpoint ?? ''), p256dh: String(b?.keys?.p256dh ?? ''), auth: String(b?.keys?.auth ?? '') }
  try { const u = new URL(s.endpoint); if (u.protocol !== 'https:' && !(plain && u.protocol === 'http:')) return null; return s.endpoint.length < 1000 && from64(s.p256dh).length === 65 && from64(s.auth).length === 16 ? s : null } catch { return null }
}
