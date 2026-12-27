// Talks to google/Code.gs, which runs in the owner's Google account.
export const connected = (env) => Boolean(env.GOOGLE_SCRIPT_URL && env.GOOGLE_SCRIPT_KEY)

/** Returns the answer. `error` in it is a word such as "taken", or "unreachable". */
export async function google(env, action, more = {}) {
  if (!connected(env)) return { error: 'unreachable' }
  try {
    // Google answers with a redirect to the result, which fetch follows
    const reply = await fetch(env.GOOGLE_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...more, action, key: env.GOOGLE_SCRIPT_KEY }), signal: AbortSignal.timeout(25_000) })
    const answer = await reply.json()
    if (answer.error && answer.error !== 'gone') console.error(`Google, ${action}: ${answer.error} ${answer.detail ?? ''}`)
    return answer
  } catch (e) {
    console.error(`Google, ${action}: ${e.message}`)
    return { error: 'unreachable' }
  }
}

/** A name for the event that nobody can guess. Google allows the letters a to v and digits. */
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => 'abcdefghijklmnopqrstuv0123456789'[b % 32]).join('')
}
