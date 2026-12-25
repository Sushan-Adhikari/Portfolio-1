import { useState } from 'react'

export default function BibTeX({ entry, title }) {
  const [status, setStatus] = useState('')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(entry)
      setStatus('Copied')
    } catch {
      setStatus('Select the text to copy it')
    }
  }

  return (
    <details className="bibtex">
      <summary>
        BibTeX<span className="sr-only">: {title}</span>
      </summary>
      <div className="bibtex-box">
        <pre tabIndex={0}>{entry}</pre>
        <div className="bibtex-actions">
          <button type="button" onClick={copy}>
            Copy BibTeX
          </button>
          <span role="status">{status}</span>
        </div>
      </div>
    </details>
  )
}
