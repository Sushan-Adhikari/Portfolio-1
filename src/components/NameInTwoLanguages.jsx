import { useLayoutEffect, useEffect, useRef, useState } from 'react'

// The headline as a word alignment, the drawing used for translations: each English word is joined to the
// Nepali word that says the same. The verb is last in Nepali, so its line crosses the others.
const useDrawing = typeof window === 'undefined' ? useEffect : useLayoutEffect

export default function NameInTwoLanguages({ first, last, nepaliFirst, nepaliLast }) {
  const english = ['I', 'am', first, last]
  const nepali = [['म', 0], [nepaliFirst, 2], [nepaliLast, 3], ['हुँ', 1]] // each with its English word
  const box = useRef(null)
  const [drawing, setDrawing] = useState(null)
  const [chosen, setChosen] = useState(null)

  useDrawing(() => {
    const measure = () => {
      const frame = box.current.getBoundingClientRect()
      const middle = (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2 - frame.x, top: r.y - frame.y, bottom: r.bottom - frame.y } }
      const [above, below] = ['p', 'h1'].map((row) => [...box.current.querySelectorAll(`${row} [data-word]`)].map((e) => ({ word: Number(e.dataset.word), ...middle(e) })))
      setDrawing({ width: frame.width, height: frame.height, lines: above.map((a) => { const b = below.find((w) => w.word === a.word); return { word: a.word, x1: a.x, y1: a.bottom + 5, x2: b.x, y2: b.top - 5 } }) })
    }
    measure()
    document.fonts?.ready.then(() => box.current && measure())
    const watch = new ResizeObserver(measure)
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [first, last, nepaliFirst, nepaliLast])

  const word = (text, i) => (
    <span key={i} data-word={i} className={chosen === i ? 'chosen' : undefined} onPointerEnter={() => setChosen(i)} onPointerLeave={() => setChosen(null)}>{text}</span>
  )
  const spaced = (words) => words.flatMap((w, i) => (i ? [' ', w] : [w]))

  return (
    <div className="aligned" ref={box}>
      <p lang="ne">{spaced(nepali.map(([text, i]) => word(text, i)))}</p>
      <h1>{spaced(english.map(word))}<span className="sr-only">, AI/ML researcher</span></h1>
      {drawing ? (
        <svg viewBox={`0 0 ${drawing.width} ${drawing.height}`} aria-hidden="true">
          {drawing.lines.map(({ word: i, ...line }) => <line key={i} {...line} pathLength="1" className={[i === 1 ? 'verb' : '', chosen === i ? 'chosen' : ''].join(' ').trim() || undefined} />)}
        </svg>
      ) : null}
    </div>
  )
}
