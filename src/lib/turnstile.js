// Cloudflare Turnstile: checks that a person is sending the message, usually without asking anything.
let loading = null

function load() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('blocked')))
    script.onerror = () => { loading = null; script.remove(); reject(new Error('blocked')) }
    document.head.appendChild(script)
  })
  return loading
}

/** Shows the check in `box`. `onToken` gets a token, or '' when the last one ran out. Returns { reset, remove }. */
export async function showCheck(box, { siteKey, onToken, onError }) {
  const turnstile = await load()
  const id = turnstile.render(box, {
    sitekey: siteKey,
    action: 'contact',
    size: 'flexible',
    theme: document.body.dataset.theme === 'dark' ? 'dark' : 'light',
    callback: onToken,
    'expired-callback': () => onToken(''),
    'error-callback': () => { onToken(''); onError?.(); return true },
  })
  return { reset: () => { onToken(''); turnstile.reset(id) }, remove: () => turnstile.remove(id) }
}
