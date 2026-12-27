// Small things that every route uses.
export const DAY = 24 * 3600e3
export const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
export const who = (request) => ({ address: request.headers.get('CF-Connecting-IP') ?? '', agent: request.headers.get('User-Agent') ?? '' })
export const site = (env) => env.ORIGINS.split(' ')[0]
export const quiet = () => json({ message: 'The calendar does not answer. Please try again in a minute.' }, 502)

/** Asks Cloudflare whether the token belongs to a solved check from this site. */
export async function human(token, address, env) {
  if (!token || token.length > 2048) return false
  const reply = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: address }) })
  const r = await reply.json().catch(() => ({}))
  if (!r.success) return false
  if (env.TURNSTILE_SECRET.startsWith('1x0000')) return true // the published test key has no real host name
  return r.action === 'contact' && env.ORIGINS.split(' ').some((o) => new URL(o).hostname === r.hostname)
}
