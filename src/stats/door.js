// Asks the server, and shows the door again when it refuses. A device keeps a random word instead of the password,
// and the word can be taken back from any other device.
import { SERVER } from '../config.js'

sessionStorage.removeItem('panel') // the first version kept the password here
let session = localStorage.getItem('panel-session') ?? sessionStorage.getItem('panel-session') ?? ''
let refused = () => {}

export const signedIn = () => Boolean(session)
export const onRefused = (action) => { refused = action }
function leave(message) {
  session = ''
  for (const kept of [localStorage, sessionStorage]) for (const name of ['panel-session', 'panel-calendar']) kept.removeItem(name)
  refused(message)
}
export async function signOut() {
  await ask('/session', 'DELETE').catch(() => {})
  await navigator.serviceWorker?.getRegistration('/stats/').then((r) => r?.pushManager?.getSubscription()).then((s) => s?.unsubscribe()).catch(() => {})
  leave('')
}

export async function ask(path, method = 'GET', body, word = session) {
  const reply = await fetch(SERVER + path, { method, headers: { Authorization: `Bearer ${word}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }).catch(() => null)
  if (!reply) throw Object.assign(new Error('The server cannot be reached. Are you online?'), { offline: true })
  const answer = await reply.json().catch(() => ({ message: 'The server had a problem.' }))
  if (reply.ok) return answer
  if (reply.status === 401 && word === session) leave('Please enter your password again.')
  throw Object.assign(new Error(answer.message), { status: reply.status, missing: answer.missing })
}

function thisDevice() {
  const a = navigator.userAgent, system = /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) ? 'iPad' : /Android/.test(a) ? 'Android' : /Mac/.test(a) ? 'Mac' : /Windows/.test(a) ? 'Windows' : 'Computer'
  const browser = /Edg/.test(a) ? 'Edge' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /Chrome|CriOS/.test(a) ? 'Chrome' : 'Safari'
  return `${system}, ${matchMedia('(display-mode: standalone)').matches ? 'app' : browser}`
}
/** Tries the password. Throws an error with the reason when it is wrong. */
export async function enter(password, stay) {
  const answer = await ask('/session', 'POST', { name: thisDevice() }, password)
  session = answer.session;
  (stay ? localStorage : sessionStorage).setItem('panel-session', session)
}
