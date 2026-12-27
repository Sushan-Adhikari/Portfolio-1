import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { SERVER } from '../config'
import { track } from '../lib/analytics'
import { addresses, readAnswer } from '../lib/answerText'
import content from '../data/content.json' with { type: 'json' }

const IDEAS = ['What does Sushan work on?', 'Which papers are peer-reviewed?', 'Which projects can I try here?', 'What did he build at Nurvexa?']
const FIRST_WORD = 15e3 // milliseconds
const known = addresses(content)
const PHONE = '(max-width: 640px)'

/** Keeps the window in the part of the screen that the keyboard leaves free. iPhones lay the keyboard over the page, so CSS alone cannot know. */
function stayInView(panel) {
  const view = window.visualViewport, phone = window.matchMedia(PHONE)
  if (!view) return undefined
  const place = () => {
    const free = phone.matches && view.scale < 1.05, tight = view.height < 480, height = Math.min(640, view.height - (tight ? 0 : 64))
    panel.classList.toggle('tight', free && tight)
    Object.assign(panel.style, free ? { top: `${view.offsetTop + view.height - height}px`, bottom: 'auto', height: `${height}px` } : { top: '', bottom: '', height: '' })
  }
  place()
  view.addEventListener('resize', place)
  view.addEventListener('scroll', place)
  return () => { view.removeEventListener('resize', place); view.removeEventListener('scroll', place) }
}

/** Asks the server and hands over the answer as it grows. Throws when there is no usable answer. */
async function askServer(question, before, signal, onText) {
  const reply = await fetch(`${SERVER}/ask`, { method: 'POST', body: JSON.stringify({ question, before }), signal })
  if (!reply.ok || !reply.body) throw new Error(String(reply.status))
  const reader = reply.body.getReader(), decoder = new TextDecoder()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    text += decoder.decode(value, { stream: !done })
    if (text) onText(text)
    if (done) break
  }
  if (!text.trim()) throw new Error('empty')
}

/** Without the model: finds the parts of the site that match the words of the question. */
async function askPage(question) {
  const { buildKnowledgeBase, buildStrictAnswer } = await import('../lib/cvAssistant')
  return buildStrictAnswer(question, buildKnowledgeBase()).answer
}

function Answer({ text, onLeave }) {
  const line = (pieces) => pieces.map((p, i) => {
    if (typeof p === 'string') return p
    const away = p.href.startsWith('http') || p.href.endsWith('.pdf')
    return <a key={i} href={p.href} onClick={p.href.startsWith('#') ? onLeave : undefined} {...(away ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{p.label}</a>
  })
  return readAnswer(text, known).map((block, i) => (block.list ? <ul key={i}>{block.lines.map((l, k) => <li key={k}>{line(l)}</li>)}</ul> : <p key={i}>{line(block.lines[0])}</p>))
}

/** `aside` hides the button on phones, where it would cover the first screen. */
export default function Assistant({ aside }) {
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState([]) // { question, answer, state: 'thinking' | 'writing' | 'done', simple }
  const [input, setInput] = useState('')
  const running = useRef(null), field = useRef(null), button = useRef(null), log = useRef(null), last = useRef(null), panel = useRef(null)
  const busy = turns.length > 0 && turns.at(-1).state !== 'done'

  // On a touch screen the keyboard would hide the ideas, so there it waits for a tap on the field
  useEffect(() => { if (open) (window.matchMedia('(hover: none)').matches ? panel : field).current?.focus({ preventScroll: true }) }, [open])
  useEffect(() => (open ? stayInView(panel.current) : undefined), [open])
  useEffect(() => () => running.current?.abort(), [])
  // a new question goes to the top of the window, and the answer grows below it
  useEffect(() => { if (last.current && log.current) log.current.scrollTop = last.current.offsetTop - 12 }, [turns.length, open])

  const change = (part) => setTurns((all) => all.map((t, i) => (i === all.length - 1 ? { ...t, ...part } : t)))
  const close = () => { flushSync(() => setOpen(false)); button.current?.focus({ preventScroll: true }) }

  const ask = async (words) => {
    const question = words.trim()
    if (!question || busy) return
    const before = turns.filter((t) => t.state === 'done' && !t.simple).slice(-3).map(({ question: q, answer }) => ({ question: q, answer }))
    setTurns((all) => [...all, { question, answer: '', state: 'thinking' }])
    setInput('')
    track('link', 'CV assistant / Question')
    const stop = new AbortController(), slow = setTimeout(() => stop.abort(), FIRST_WORD)
    running.current = stop
    let got = ''
    try {
      await askServer(question, before, stop.signal, (answer) => { clearTimeout(slow); got = answer; change({ answer, state: 'writing' }) })
      change({ state: 'done' })
    } catch {
      if (got) change({ state: 'done' }) // stopped by the visitor, or the connection broke in the middle
      else change({ answer: await askPage(question).catch(() => 'That did not work. Please write to me instead: the contact form is at the end of the page.'), state: 'done', simple: true })
    } finally { clearTimeout(slow) }
  }

  return (
    <div className="assistant">
      <button ref={button} className={`assistant-open${aside ? ' aside' : ''}`} aria-expanded={open} aria-controls="assistant" onClick={() => (open ? close() : setOpen(true))} hidden={open}>
        <i className="fas fa-comment-dots" aria-hidden="true"></i>
        <span>Ask about my work</span>
      </button>

      <section id="assistant" ref={panel} tabIndex={-1} className="assistant-window" role="dialog" aria-label="Questions about Sushan" hidden={!open} onKeyDown={(e) => { if (e.key === 'Escape') close() }}>
        <header>
          <h2>Ask about my work</h2>
          {turns.length ? <button type="button" onClick={() => { running.current?.abort(); setTurns([]); field.current?.focus() }}>Start again</button> : null}
          <button type="button" className="assistant-close" aria-label="Close" onClick={close}><i className="fas fa-times" aria-hidden="true"></i></button>
        </header>

        <div className="assistant-log" ref={log} aria-live="polite" aria-busy={busy}>
          {turns.length ? null : (
            <div className="assistant-start">
              <p>Papers, projects, experience: ask in your own words and in any language.</p>
              <ul>{IDEAS.map((idea) => <li key={idea}><button type="button" onClick={() => ask(idea)}>{idea}</button></li>)}</ul>
            </div>
          )}
          {turns.map((t, i) => (
            <div className="assistant-turn" key={i} ref={i === turns.length - 1 ? last : null}>
              <p className="assistant-question">{t.question}</p>
              {t.state === 'thinking' ? <p className="assistant-wait">Reading the site<span aria-hidden="true"><i></i><i></i><i></i></span></p> : (
                <div className="assistant-answer">
                  <Answer text={t.answer} onLeave={() => { if (window.innerWidth <= 640) setOpen(false) }} />
                  {t.simple ? <small>The AI model is not available right now, so this is a simple search of the page.</small> : null}
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); ask(input) }}>
          <input ref={field} type="text" value={input} maxLength={500} placeholder="Your question" aria-label="Your question" enterKeyHint="send" autoComplete="off" onChange={(e) => setInput(e.target.value)} />
          {busy ? <button key="stop" type="button" onClick={() => running.current?.abort()}>Stop</button> : <button key="ask" type="submit" disabled={!input.trim()}>Ask</button>}
          <small>An AI model on Cloudflare answers from the text of this site. It can be wrong. I do not keep the questions.</small>
        </form>
      </section>
    </div>
  )
}
