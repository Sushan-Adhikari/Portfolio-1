// Small helpers for the pages that are not made with React: /stats/ and /meet/.
export function make(tag, props = {}, ...children) {
  const { dataset, style, attributes, ...rest } = props, e = Object.assign(document.createElement(tag), rest)
  Object.assign(e.dataset, dataset); Object.assign(e.style, style)
  for (const [k, v] of Object.entries(attributes ?? {})) e.setAttribute(k, v)
  e.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false))
  return e
}

/** A button that does something only when it is pressed twice within four seconds. */
export function twice(label, question, action, className = 'quiet') {
  const b = make('button', { type: 'button', className }, label)
  let sure = 0
  b.onclick = async () => {
    if (Date.now() > sure) { sure = Date.now() + 4000; b.textContent = question; setTimeout(() => { if (b.isConnected && !b.disabled && Date.now() >= sure) b.textContent = label }, 4050); return }
    b.disabled = true
    try { await action() } catch (e) { b.textContent = e.message } finally { b.disabled = false }
  }
  return b
}
