// The panel as an app: installing it, notifications, and the devices that are signed in.
import { make, twice } from '../lib/dom.js'
import { ask, signOut } from './door.js'

let install = null // Chrome and Edge hand over their own window for installing
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; document.dispatchEvent(new Event('can-install')) })
export const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
const worker = 'serviceWorker' in navigator ? navigator.serviceWorker.register('/stats/sw.js', { scope: '/stats/' }).catch(() => null) : Promise.resolve(null)
navigator.serviceWorker?.addEventListener('message', (e) => { if (/^#[a-z]+$/.test(e.data?.go ?? '')) location.hash = e.data.go })

const part = (title, note, ...content) => make('section', { className: 'part' }, make('header', {}, make('h2', {}, title), note ? make('p', {}, note) : null), make('div', { className: 'body' }, content))
const bytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const same = (a, b) => a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i])

export async function showPhone(place) {
  const { sessions, key } = await ask('/sessions'), ready = await worker, had = ready?.pushManager ? await ready.pushManager.getSubscription() : null
  if (!place.isConnected) return
  const here = sessions.find((s) => s.here), on = Boolean(had && here?.rings && Notification.permission === 'granted')
  const says = make('p', { className: 'told', attributes: { role: 'status' } }), again = async (text) => { await showPhone(place); place.querySelector('.told').textContent = text }
  const button = (label, action, className = '') => { const b = make('button', { type: 'button', className }, label); b.onclick = async () => { b.disabled = true; try { await action() } catch (e) { says.textContent = e.message } b.disabled = false }; return b }
  const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

  const turnOn = async () => {
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked for this site. Allow them in the settings of the browser, and try again.')
    const mine = bytes(key)
    if (had && !same(had.options.applicationServerKey, mine)) await had.unsubscribe()
    const to = await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: mine }).catch(() => { throw new Error('This browser could not reach its notification service. Please try again later.') })
    await ask('/push', 'PUT', to.toJSON()); await again('Notifications are on.')
  }
  const rings = !ready || !('PushManager' in window) || !('Notification' in window)
    ? make('p', {}, apple && !isApp() ? 'On an iPhone, notifications work once the app is on your Home Screen. Open it there and come back to this page.' : 'This browser cannot show notifications.')
    : on ? make('div', { className: 'do' }, button('Send a test', async () => { const { sent } = await ask('/push/test', 'POST', {}); says.textContent = sent ? 'Sent. It should appear in a moment.' : 'It could not be sent. Turn notifications off and on again.' }, 'second'), button('Turn off', async () => { await ask('/push', 'DELETE'); await had.unsubscribe(); await again('Notifications are off.') }, 'quiet'))
      : button('Turn on notifications', turnOn)

  const how = make('div', {})
  const drawInstall = () => how.replaceChildren(isApp() ? make('p', {}, 'You are using the app.')
    : install ? button('Install the app', async () => { install.prompt(); await install.userChoice; install = null; drawInstall() })
      : make('ul', { className: 'steps' }, make('li', {}, make('b', {}, 'iPhone or iPad: '), 'open this page in Safari, press Share, then "Add to Home Screen". Open it from there and enter the password once more.'), make('li', {}, make('b', {}, 'Android: '), 'open this page in Chrome, press the three dots, then "Install app" or "Add to Home screen".'), make('li', {}, make('b', {}, 'Computer: '), 'in Chrome or Edge, press the install sign in the address bar. In Safari, choose File, "Add to Dock".')))
  drawInstall(); document.addEventListener('can-install', () => { if (how.isConnected) drawInstall() })

  const date = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  place.replaceChildren(
    make('header', { className: 'top' }, make('div', {}, make('h1', {}, 'The panel as an app'), says)),
    part('Install', 'Only this panel is an app. Visitors of your site are not asked to install anything.', how),
    part('Notifications', 'New meetings, requests, cancellations, messages, and reminders before meetings and classes. Every device has its own switch.', rings),
    part('Signed in', 'A device that was not used for half a year is signed out by itself.', make('ul', { className: 'visits' }, sessions.map((s) => make('li', {}, make('time', {}, date(s.used)), make('div', {}, make('p', {}, make('b', {}, s.name), s.here ? ', this device' : '', s.rings ? ', with notifications' : ''), s.here ? button('Sign out', signOut, 'quiet') : twice('Sign out', 'Press again to sign it out', async () => { await ask(`/sessions/${s.id}`, 'DELETE'); await again('Signed out.') })))))),
    part('Your site', null, make('p', {}, make('a', { href: '/' }, 'Open my website')), make('p', {}, make('a', { href: '/meet/' }, 'Open the booking page'))),
  )
}
