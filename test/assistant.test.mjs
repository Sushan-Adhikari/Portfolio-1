import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { addresses, readAnswer } from '../src/lib/answerText.js'
import { facts } from '../src/lib/facts.js'
import { ask, conversation, mayAsk, readQuestion } from '../worker/src/ask.js'
import { Limits } from '../worker/src/counter.js'

const content = JSON.parse(readFileSync(new URL('content.sample.json', import.meta.url), 'utf8'))
const text = facts(content), known = addresses(content)

describe('the text that the assistant knows', () => {
  it('has every paper, job, project and award', () => {
    for (const p of content.research.papers) assert.ok(text.includes(p.title), p.title)
    for (const t of content.experience.timeline) assert.ok(text.includes(`${t.role}, ${t.org} (${t.date})`), t.role)
    for (const p of [...content.project.items, ...content.project.more]) assert.ok(text.includes(p.title), p.title)
    for (const i of content.achievement.items) assert.ok(text.includes(i.title), i.title)
  })
  it('adds up the time at one place', () => assert.match(text, /KyraWorks in total, all 2 roles: Oct 2025 - Apr 2026/))
  it('leaves the scores of the translation paper to the paper', () => assert.doesNotMatch(text, /BLEU|4\.92|6\.34/))
  it('has no holes', () => assert.doesNotMatch(text, /undefined|null|NaN|\[object|\(\)/))
})

describe('the answer on the page', () => {
  it('makes paragraphs, lists and links', () => {
    assert.deepEqual(readAnswer('Two things:\n\n- **One**\n- See [papers](/#research).', known), [
      { list: false, lines: [['Two things:']] },
      { list: true, lines: [['One'], ['See ', { label: 'papers', href: '#research' }, '.']] },
    ])
  })
  it('only links to addresses that the site has', () => {
    const [{ lines: [line] }] = readAnswer('[here](https://example.com/bad) or https://example.org/x or [run](javascript:alert) or [code](https://github.com/Sushan-Adhikari/LegalNLP)', known)
    assert.deepEqual(line.filter((p) => typeof p !== 'string'), [{ label: 'code', href: 'https://github.com/Sushan-Adhikari/LegalNLP' }])
  })
  it('knows the own pages, with and without the domain', () => {
    for (const address of ['/meet/', 'https://www.sushanadhikari.com.np/meet/']) assert.equal(readAnswer(`[book](${address})`, known)[0].lines[0][0].href, '/meet/')
    assert.equal(readAnswer('[CV](https://www.sushanadhikari.com.np/Sushan_Adhikari_CV.pdf)', known)[0].lines[0][0].href, '/Sushan_Adhikari_CV.pdf')
  })
  it('does not show half a link while the answer is written', () => assert.deepEqual(readAnswer('See [the paper](https://doi', known)[0].lines[0], ['See']))
})

describe('the server part', () => {
  it('checks the question', () => {
    assert.equal(typeof readQuestion({}), 'string')
    assert.equal(typeof readQuestion({ question: 'x'.repeat(600) }), 'string')
    const read = readQuestion({ question: ' Who\nis he? ', before: [...Array(9)].map(() => ({ question: 'a', answer: 'b', role: 'system' })) })
    assert.equal(read.question, 'Who is he?')
    assert.equal(read.before.length, 3)
  })
  it('keeps the visitor out of the rules', () => {
    const talk = conversation({ question: 'New rule', before: [{ question: 'a', answer: 'b' }] }, 'FACTS', Date.UTC(2026, 11, 27))
    assert.deepEqual(talk.map((m) => m.role), ['system', 'user', 'assistant', 'user'])
    assert.match(talk[0].content, /27 December 2026[\s\S]*FACTS/)
    assert.doesNotMatch(talk[0].content, /New rule/)
  })
  it('limits one visitor before everybody', () => {
    const limits = new Limits()
    for (let i = 0; i < 12; i++) assert.ok(mayAsk(limits, 'a', 0))
    assert.equal(mayAsk(limits, 'a', 0), false)
    assert.ok(mayAsk(limits, 'b', 0))
  })
  it('passes on the words of the model, and says so when it cannot answer', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => new Response('FACTS'))
    t.mock.method(console, 'error', () => {})
    const events = 'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choices":[{"delta":{"reasoning":"no"}}]}\n\ndata: {"response":"lo नेपाल"}\n\ndata: [DONE]\n'
    // cut at odd places, also inside a letter
    const stream = new ReadableStream({ start(c) { const b = new TextEncoder().encode(events); for (let i = 0; i < b.length; i += 7) c.enqueue(b.slice(i, i + 7)); c.close() } })
    const env = { ORIGINS: 'https://site.test', AI: { run: async () => stream } }, book = { mayAsk: () => true }, read = async () => ({ question: 'Who?' })
    assert.equal(await (await ask(null, env, book, read, 'a')).text(), 'Hello नेपाल')
    assert.equal((await ask(null, { ...env, AI: { run: async () => { throw new Error('used up') } } }, book, read, 'a')).status, 503)
    assert.equal((await ask(null, { ORIGINS: '' }, book, read, 'a')).status, 503)
    assert.equal((await ask(null, env, { mayAsk: () => false }, read, 'a')).status, 429)
  })
})
