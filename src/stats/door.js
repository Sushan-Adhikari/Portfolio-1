// Asks the server with the password, and shows the door again when it is refused.
import { SERVER } from '../config.js'

let password = sessionStorage.getItem('panel') ?? ''
let refused = () => {}

export const hasPassword = () => Boolean(password)
export const onRefused = (action) => { refused = action }
export function signOut() { password = ''; sessionStorage.removeItem('panel'); refused('') }

export async function ask(path, method = 'GET', body) {
  const reply = await fetch(SERVER + path, { method, headers: { Authorization: `Bearer ${password}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }).catch(() => null)
  if (!reply) throw new Error('The server cannot be reached.')
  const answer = await reply.json().catch(() => ({ message: 'The server had a problem.' }))
  if (reply.ok) return answer
  if (reply.status === 401) { password = ''; sessionStorage.removeItem('panel'); refused(answer.message) }
  throw Object.assign(new Error(answer.message), { status: reply.status, missing: answer.missing })
}

/** Tries the password. Throws an error with the reason when it is wrong. */
export async function enter(value) {
  password = value
  await ask('/report?days=1')
  sessionStorage.setItem('panel', value)
}
