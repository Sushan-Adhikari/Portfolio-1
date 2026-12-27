import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { test } from 'node:test'
import { blank, differences, placeName, problems, SCHEMA } from '../src/data/schema.js'
import { toPath } from '../src/lib/clicks.js'

const root = new URL('..', import.meta.url)
const content = JSON.parse(readFileSync(new URL('src/data/content.json', root), 'utf8'))
const copy = () => structuredClone(content)

test('the published text fits the schema, and its pictures exist', () => {
  assert.deepEqual(problems(content).map((p) => `${placeName(content, p.at)} ${p.message}`), [])
  for (const p of content.project.items) assert.ok(existsSync(new URL(`public${p.image.src}`, root)), p.image.src)
  for (const { figure } of content.research.papers) for (const w of figure?.widths ?? []) assert.ok(existsSync(new URL(`public${figure.src}-${w}.webp`, root)), figure.src)
})

test('every icon in the text is in the small icon font', () => {
  const css = readFileSync(new URL('public/fa/fontawesome-subset.css', root), 'utf8'), icons = [...JSON.stringify(content).matchAll(/fa[bsr] (fa-[\w-]+)/g)].map((m) => m[1])
  assert.ok(icons.length > 10)
  assert.deepEqual([...new Set(icons)].filter((i) => !css.includes(`.${i}:`) && !css.includes(`.${i}{`) && !css.includes(`.${i} `)), [])
})

test('every project link is counted under its own name', () => {
  const paths = [...content.project.items, ...content.project.more].flatMap((p) => p.links.map((l) => toPath('project', `${p.title} / ${l.label}`)))
  assert.equal(new Set(paths).size, paths.length)
})

test('text that could do harm or break the page is refused, and the place is named', () => {
  const says = (change) => { const c = copy(); change(c); return problems(c).map((p) => `${placeName(c, p.at)} ${p.message}`) }
  assert.match(says((c) => { c.project.items[0].links[0].href = 'javascript:alert(1)' })[0], /^Projects, With a picture, LegalNLP corpus, Links, Code and corpus, Address is not an address/)
  assert.match(says((c) => { c.hero.helperDownload.href = ' JavaScript:alert(1)' })[0], /cannot be used/)
  assert.match(says((c) => { c.project.items[0].image.src = '/img/../../secret.png' })[0], /Picture is missing/)
  assert.match(says((c) => { c.contact.social[0].href = '//evil.example' })[0], /not an address/)
  assert.match(says((c) => { c.about.title = '  ' })[0], /^About, Heading is empty/)
  assert.match(says((c) => { c.more = 1 })[0], /unknown part/)
  assert.match(says((c) => { delete c.research })[0], /Research is missing/)
  assert.match(says((c) => { c.project.items[1].title = c.project.items[0].title })[0], /twice/)
  assert.deepEqual(says((c) => { delete c.experience.timeline[0].links; c.experience.timeline[0].orgLink = '' }), [])
  assert.ok(problems(null).length && problems([]).length)
})

test('a new entry only lacks what a person has to write', () => {
  const papers = SCHEMA.fields.research.fields.papers
  assert.ok(problems(blank(papers.of), papers.of).every((p) => p.message === 'is empty'))
})

test('differences are found where they are', () => {
  const after = copy()
  after.project.items[2].description = 'New'
  after.about.interests.push('More')
  assert.deepEqual(differences(content, after).map((at) => placeName(after, at)), ['About, Research interests', 'Projects, With a picture, SIL compiler, Description'])
  assert.deepEqual(differences(content, copy()), [])
})
