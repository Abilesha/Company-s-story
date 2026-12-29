import { useId, useState, type DragEvent } from 'react'
import { MAX_BYTES } from '../core/ingest/readFile'
import { SAMPLES } from './samples'

interface Props { onText: (text: string) => void; onProblem: (title: string, detail: string) => void }

export function OpenFile({ onText, onProblem }: Props) {
  const input = useId()
  const [over, setOver] = useState(false)

  async function take(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_BYTES) return onProblem('This file is too large', 'The limit is 5 MB. A company’s list of filings is normally a few kilobytes.')
    try { onText(await file.text()) } catch { onProblem('We couldn’t open this file', 'Your browser refused to read it. Try choosing it again.') }
  }
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]) }

  return (
    <div className="open-file" id="open-file">
      <div className={`drop ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <input id={input} type="file" accept=".json,application/json" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
        <label htmlFor={input} className="button primary">Choose a JSON file</label>
        <p>or drop it here. It stays on your device.</p>
      </div>
      <div>
        <h2>Or try an example</h2>
        <ul className="samples">
          {SAMPLES.map((s) => <li key={s.name}><button type="button" onClick={() => onText(s.text)}><strong>{s.name}</strong><span>{s.about}</span></button></li>)}
        </ul>
      </div>
    </div>
  )
}
