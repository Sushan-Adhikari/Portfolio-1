// Changes the text of the site. The forms are made from src/data/schema.js. Publishing makes a commit on GitHub,
// which tests, builds and publishes the site as always, so every change can be seen and taken back.
import { make, twice } from '../lib/dom.js'
import { blank, differences, placeName, problems, SCHEMA } from '../data/schema.js'
import { ask } from './door.js'
import { cvFile, picture } from './files.js'
import { ago } from './words.js'

const KEPT = 'panel-draft' // changes that are not published stay in this browser
const CV = 'public/Sushan_Adhikari_CV.pdf'
const PAGE_ID = { hero: 'home', project: 'portfolio', startup: 'startups', achievement: 'achievements', certification: 'certifications', testimonial: 'testimonials' }

let saved = null // the text on GitHub
let version = ''
let draft = null
let files = new Map() // path -> base64, for new pictures and the CV
let part = 'hero'
let open = new WeakSet() // entries that are unfolded
let place = null
let bar = null
let watching = 0
let state = null // { text, bad, page } about the last time something was published

const changed = () => (draft ? differences(saved, draft) : [])
const used = () => { const text = JSON.stringify(draft); return [...files].filter(([path]) => path === CV || text.includes(`"${path.replace(/^public/, '')}"`)) }
export const unsaved = () => Boolean(draft) && (changed().length > 0 || files.has(CV))

function keep() {
  if (state && !state.busy) state = null // it was about the text before this change
  try {
    if (unsaved()) localStorage.setItem(KEPT, JSON.stringify({ version, draft, files: used().filter(([p]) => p !== CV) }))
    else localStorage.removeItem(KEPT)
  } catch { /* too large for this browser: the changes then only live as long as the page */ }
  drawBar()
}

export async function showEditor(where) {
  place = where
  if (!draft) {
    try { await fresh() } catch (e) {
      if (!e.missing) throw e
      place.replaceChildren(make('header', { className: 'top' }, make('div', {}, make('h1', {}, 'Editing is not set up yet'), make('p', { className: 'sum' }, 'Run this once in the Terminal: ', make('code', {}, 'cd ~/Desktop/Project/cloudflare-setup && node setup.mjs editor')))))
      return
    }
  }
  if (place.isConnected) drawAll()
}

async function fresh(forget = false) {
  const now = await ask('/content')
  saved = now.content; version = now.version; draft = structuredClone(saved); files = new Map(); open = new WeakSet()
  if (forget) { localStorage.removeItem(KEPT); return }
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT))
    if (kept?.version === version) { draft = kept.draft; files = new Map(kept.files) } else if (kept) { localStorage.removeItem(KEPT); state = { text: 'There were unpublished changes here, but the site has been changed since. They were dropped.', bad: true } }
  } catch { /* nothing kept */ }
}

// ---- the page ----

function drawAll() {
  const names = [...Object.entries(SCHEMA.fields).filter(([, s]) => s.kind === 'group').map(([k, s]) => [k, s.label]), ['cv', 'CV'], ['history', 'Earlier versions']]
  const menu = make('ul', { className: 'parts' }, names.map(([k, name]) => { const b = make('button', { type: 'button', ariaPressed: String(k === part) }, name); b.onclick = () => { part = k; drawAll(); scrollTo({ top: 0 }) }; return make('li', {}, b) }))
  bar = make('div', { className: 'bar-bottom' })
  const body = make('div', { className: 'form' }, make('h1', {}, names.find(([k]) => k === part)[1]))
  if (part === 'cv') body.append(cv())
  else if (part === 'history') body.append(earlier())
  else body.append(...fields(SCHEMA.fields[part], draft[part], [part]))
  place.replaceChildren(make('div', { className: 'editor' }, menu, body), bar)
  drawBar()
  const list = menu.getBoundingClientRect(), chosen = menu.querySelector('[aria-pressed="true"]').getBoundingClientRect()
  menu.scrollLeft += chosen.x - list.x - 40 // on a phone the menu is one line
}

function redraw(focus) { const y = scrollY; drawAll(); scrollTo({ top: y }); if (focus) document.getElementById(focus)?.focus() }

// ---- fields ----

const idOf = (at) => `f-${at.join('-')}`
const fields = (schema, value, at) => Object.entries(schema.fields).filter(([, s]) => s.kind !== 'code').map(([k, s]) => field(s, value, k, [...at, k]))

/** One field of the form. It writes straight into `parent[key]`. */
function field(schema, parent, key, at) {
  const id = idOf(at), value = parent[key]
  const set = (v) => { if (schema.optional && (v === '' || v?.length === 0)) delete parent[key]; else parent[key] = v; keep() }
  const label = schema.label ? make('label', { htmlFor: id }, schema.label, schema.optional ? make('small', {}, ' (can be empty)') : null) : null
  const wrap = (...content) => make('div', { className: 'field' }, label, content)
  const input = (tag, props) => { const e = make(tag, { id, value: value ?? '', ...(label ? {} : { ariaLabel: placeName(draft, at) }), ...props }); e.oninput = () => set(e.value); return e }
  switch (schema.kind) {
    case 'line': return wrap(input('input', { maxLength: 400 }))
    case 'link': return wrap(input('input', { maxLength: 600, inputMode: 'url', placeholder: 'https://', spellcheck: false }))
    case 'text': return wrap(input('textarea', { maxLength: 6000, rows: Math.min(14, Math.max(2, Math.ceil((value?.length ?? 0) / 85), (value?.split('\n').length ?? 0))), className: schema.plain ? 'plain' : '', spellcheck: !schema.plain }))
    case 'yes': { const e = make('input', { type: 'checkbox', id, checked: value }); e.onchange = () => set(e.checked); return make('label', { className: 'mine' }, e, schema.label) }
    case 'one': { const e = make('select', { id }, schema.from.map(([v, name]) => make('option', { value: v, selected: v === value }, name))); e.onchange = () => set(e.value); return wrap(e) }
    case 'tags': { const e = make('textarea', { id, rows: Math.max(2, (value?.length ?? 0) + 1), value: (value ?? []).join('\n') }); e.oninput = () => set(e.value.split('\n').map((t) => t.trim()).filter(Boolean)); return make('div', { className: 'field' }, make('label', { htmlFor: id }, schema.label, make('small', {}, ' (one on each line)')), e) }
    case 'group': return make('fieldset', { className: 'group' }, make('legend', {}, schema.label), fields(schema, value, at))
    case 'picture': return wrap(pictureField(parent, key, id))
    case 'list': return listField(schema, parent, key, at)
    default: return null
  }
}

function listField(schema, parent, key, at) {
  const items = parent[key] ?? [], simple = schema.of.kind !== 'group', nested = at.length > 2
  const change = (action, focus) => { const list = parent[key] ?? (parent[key] = []); action(list); if (schema.optional && !list.length) delete parent[key]; keep(); redraw(focus) }
  const move = (i, step, name) => { const b = make('button', { type: 'button', className: 'move', id: `${idOf([...at, i])}-${step < 0 ? 'up' : 'down'}`, disabled: !items[i + step], ariaLabel: `Move ${name} ${step < 0 ? 'up' : 'down'}` }, step < 0 ? '↑' : '↓'); b.onclick = (e) => { e.preventDefault(); change((l) => l.splice(i + step, 0, ...l.splice(i, 1)), `${idOf([...at, i + step])}-${step < 0 ? 'up' : 'down'}`) }; return b }
  const remove = (i) => (simple ? (() => { const b = make('button', { type: 'button', className: 'quiet', ariaLabel: `Remove ${schema.one} ${i + 1}` }, 'Remove'); b.onclick = () => change((l) => l.splice(i, 1)); return b })() : twice('Remove', `Remove this ${schema.one}?`, () => change((l) => l.splice(i, 1))))
  const add = make('button', { type: 'button', className: 'second' }, `Add ${/^[aeiou]/.test(schema.one) ? 'an' : 'a'} ${schema.one}`)
  // new jobs, papers and news belong on top, everything else at the end
  add.onclick = () => { const top = ['paper', 'entry', 'news item'].includes(schema.one) && at[0] !== 'contact', made = blank(schema.of), i = top ? 0 : items.length; if (!simple) open.add(made); change((l) => l.splice(i, 0, made), simple ? idOf([...at, i]) : idOf([...at, i, Object.keys(schema.of.fields).find((k) => ['line', 'text'].includes(schema.of.fields[k].kind))])) }
  const rows = items.map((item, i) => {
    const place = [...at, i], name = simple ? `${schema.one} ${i + 1}` : placeName(draft, place).split(', ').slice(at.length).join(', ') || schema.one
    if (simple) return make('li', { className: 'simple' }, field(schema.of, items, i, place), make('div', { className: 'tools' }, move(i, -1, name), move(i, 1, name), remove(i)))
    const d = make('details', { open: open.has(item) }, make('summary', {}, make('span', {}, item.title || item.role || item.name || item.label || item.author || item.text || `New ${schema.one}`), make('span', { className: 'tools' }, move(i, -1, name), move(i, 1, name))))
    const fill = () => { if (d.children.length === 1) d.append(make('div', { className: 'inside' }, fields(schema.of, item, place), make('p', {}, remove(i)))) }
    if (d.open) fill()
    d.ontoggle = () => { if (d.open) { open.add(item); fill() } else open.delete(item) }
    return make('li', {}, d)
  })
  return make('div', { className: nested ? 'list nested' : 'list' }, schema.label ? make('h2', {}, schema.label) : null, make('ul', {}, rows), add)
}

function pictureField(parent, key, id) {
  const value = parent[key], path = `public${value.src}`, says = make('p', { className: 'says', attributes: { role: 'status' } })
  const image = value.src ? make('img', { src: files.has(path) ? `data:;base64,${files.get(path)}` : value.src, alt: parent.alt ?? '', width: 240 }) : null
  const choose = make('input', { type: 'file', id, accept: 'image/*' })
  choose.onchange = async () => {
    try {
      says.textContent = 'Making it smaller...'
      const made = await picture(choose.files[0], parent.title)
      files.delete(path); files.set(made.path, made.data)
      parent[key] = { ...value, src: made.path.replace(/^public/, ''), width: made.width, height: made.height }
      keep(); redraw(id)
    } catch (e) { says.textContent = e.message }
  }
  return make('div', { className: 'picture' }, image, make('div', {}, choose, make('p', { className: 'read' }, 'Any size, best about 16 to 10. It is made 640 pixels wide.'), says))
}

function cv() {
  const says = make('p', { className: 'says', attributes: { role: 'status' } }, files.has(CV) ? 'A new CV is ready to be published.' : ''), choose = make('input', { type: 'file', id: 'cv', accept: 'application/pdf' })
  choose.onchange = async () => { try { files.set(CV, await cvFile(choose.files[0])); says.textContent = 'A new CV is ready to be published.' } catch (e) { says.textContent = e.message } keep() }
  return make('div', { className: 'field' }, make('p', {}, make('a', { href: '/Sushan_Adhikari_CV.pdf', target: '_blank' }, 'Open the CV that is online now')), make('label', { htmlFor: 'cv' }, 'Replace it with another PDF'), choose, says, make('p', { className: 'read' }, 'The links to the CV stay the same. The text of the site does not change by itself, so update that too.'))
}

function earlier() {
  const box = make('div', {}, make('p', { className: 'nothing' }, 'One moment...'))
  ask('/content/history').then(({ history }) => box.replaceChildren(make('p', {}, 'Loading a version puts its text into the forms. The site only changes when you publish it.'), make('ul', { className: 'visits' }, history.map((h, i) => {
    const load = async () => { const old = await ask(`/content?at=${h.id}`), bad = problems(old.content); if (bad.length) throw new Error('This version is too old to be loaded here.'); draft = old.content; keep(); redraw() }
    return make('li', {}, make('time', { dateTime: new Date(h.at).toISOString(), title: new Date(h.at).toLocaleString('en-GB') }, ago(h.at)), make('div', {}, make('p', {}, h.message), i ? twice('Load this version', 'Replace the text in the forms?', load) : make('p', { className: 'read' }, 'This is the newest one.')))
  })))).catch((e) => box.replaceChildren(make('p', { className: 'nothing' }, e.message)))
  return box
}

// ---- publishing ----

function drawBar() {
  if (!bar) return
  const list = changed(), n = list.length + (files.has(CV) ? 1 : 0)
  bar.hidden = !n && !state
  if (!n) { bar.replaceChildren(make('p', { className: state?.bad ? 'bad' : '', attributes: { role: 'status' } }, state?.text ?? '', state?.page ? [' ', make('a', { href: state.page, target: '_blank', rel: 'noopener' }, 'Look at GitHub')] : null)); return }
  const see = make('button', { type: 'button', className: 'second' }, 'Preview'), go = make('button', { type: 'button', disabled: Boolean(state?.busy) }, state?.busy ? 'Publishing...' : 'Publish')
  see.onclick = preview; go.onclick = publish
  const names = [...list.map((at) => placeName(draft, at)), ...(files.has(CV) ? ['CV'] : [])]
  bar.replaceChildren(make('details', { open: bar.querySelector('details')?.open }, make('summary', {}, `${n} ${n === 1 ? 'change' : 'changes'} not published yet`), make('ul', {}, names.map((t) => make('li', {}, t)))),
    make('div', { className: 'do' }, twice('Discard', 'Throw all changes away?', async () => { state = null; await fresh(true); redraw() }), see, go),
    state?.text ? make('p', { className: state.bad ? 'bad' : '', attributes: { role: 'alert' } }, state.text, state.at ? [' ', (() => { const b = make('button', { type: 'button', className: 'quiet' }, 'Go there'); b.onclick = () => visit(state.at); return b })()] : null) : '')
}

/** Unfolds everything around a field and puts the cursor there. */
function visit(at) {
  part = at[0]
  let value = draft
  for (const step of at) { value = value?.[step]; if (value && typeof value === 'object') open.add(value) }
  drawAll()
  for (let i = at.length; i > 0; i--) { const e = document.getElementById(idOf(at.slice(0, i))); if (e) { e.scrollIntoView({ block: 'center' }); e.focus(); return } }
}

async function publish() {
  const [first] = problems(draft)
  if (first) { state = { text: `${placeName(draft, first.at)} ${first.message}.`, bad: true, at: first.at }; drawBar(); return }
  const names = [...changed().map((at) => placeName(draft, at)), ...(files.has(CV) ? ['CV'] : [])]
  state = { busy: true, text: '' }; drawBar()
  try {
    const sent = structuredClone(draft)
    const { commit } = await ask('/content', 'PUT', { content: sent, version, files: used().map(([path, data]) => ({ path, data })), note: `Edit ${names[0]}${names.length > 1 ? ` and ${names.length - 1} more` : ''}` })
    localStorage.removeItem(KEPT)
    const now = await ask(`/content?at=${commit}`)
    saved = now.content; version = now.version; files = new Map()
    state = { text: 'Published. GitHub is building the site now, which takes about two minutes.' }
    watch(commit)
  } catch (e) { state = { text: e.message, bad: true } }
  if (place.isConnected) redraw()
}

function watch(commit) {
  clearInterval(watching)
  const began = Date.now()
  watching = setInterval(async () => {
    const { state: how, page } = await ask(`/content/progress/${commit}`).catch(() => ({}))
    if (how === 'live') state = { text: 'It is online. Reload the site to see it.' }
    else if (how === 'failed') state = { text: 'The checks on GitHub failed, so the site stays as it was. Your text is saved there.', bad: true, page }
    else if (how === 'replaced') state = { text: 'A newer change took over, and this one is part of it.' }
    else if (Date.now() - began > 10 * 60e3) state = { text: 'This takes longer than usual.', bad: true, page: page ?? 'https://github.com/Sushan-Adhikari/Portfolio-1/actions' }
    else return
    clearInterval(watching); drawBar()
  }, 8000)
}

/** Shows the real site with the changes, in a frame. Nothing is sent for this. */
function preview() {
  const shown = structuredClone(draft)
  for (const p of shown.project.items) { const data = files.get(`public${p.image.src}`); if (data) p.image.src = `data:;base64,${data}` }
  try { sessionStorage.setItem('draft', JSON.stringify(shown)) } catch { state = { text: 'The new pictures are too large for a preview.', bad: true }; drawBar(); return }
  const frame = make('iframe', { src: `/?preview#${PAGE_ID[part] ?? (part in draft ? part : 'home')}`, title: 'Preview of the site' }), narrow = make('input', { type: 'checkbox' }), close = make('button', { type: 'button' }, 'Close')
  narrow.onchange = () => { box.dataset.narrow = narrow.checked }
  const box = make('dialog', { className: 'preview' }, make('div', { className: 'do' }, make('b', {}, 'Preview, not published'), make('label', { className: 'mine' }, narrow, 'As on a phone'), close), frame)
  close.onclick = () => box.close()
  box.onclose = () => { box.remove(); sessionStorage.removeItem('draft') }
  document.body.append(box); box.showModal()
}
