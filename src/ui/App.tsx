import { useEffect, useMemo, useRef, useState } from 'react'
import { storyFromText, type CompanyStory, type StoryResult } from '../core'
import { Chapters } from './Chapters'
import { YearChart } from './chart/YearChart'
import { YearStrip } from './chart/YearStrip'
import { DataNotes } from './DataNotes'
import { CompanyDetails, Headline, Overview } from './Hero'
import { OpenFile } from './OpenFile'
import { DEFAULT_TEXT } from './samples'
import { useYearSelection } from './useYearSelection'

/** The reader's own calendar date, not UTC. */
const today = () => {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

export function App({ initialText = DEFAULT_TEXT }: { initialText?: string }) {
  const [result, setResult] = useState<StoryResult>(() => storyFromText(initialText, today()))
  const [version, setVersion] = useState(0)
  const [picking, setPicking] = useState(false)
  const main = useRef<HTMLElement>(null)

  const show = (next: StoryResult) => { setResult(next); setVersion((v) => v + 1); setPicking(false) }

  useEffect(() => {
    if (version === 0) return
    window.scrollTo?.({ top: 0 })
    main.current?.focus({ preventScroll: true })
  }, [version])

  return (
    <>
      <header className="topbar">
        <a className="skip" href="#main">Skip to the story</a>
        <p className="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" /><path d="M8 24v-5M16 24V13M24 24V8" /></svg>Filing story</p>
        <button type="button" className="button" aria-expanded={picking} aria-controls="open-file" onClick={() => setPicking(!picking)}>{picking ? 'Close' : 'Open another company'}</button>
      </header>
      {picking && <OpenFile onText={(t) => show(storyFromText(t, today()))} onProblem={(title, detail) => show({ ok: false, title, detail })} />}
      <main id="main" ref={main} tabIndex={-1}>
        {result.ok
          ? <Story key={version} story={result.story} />
          : <Problem title={result.title} detail={result.detail} onReset={() => show(storyFromText(DEFAULT_TEXT, today()))} onPick={() => setPicking(true)} />}
      </main>
    </>
  )
}

function Story({ story }: { story: CompanyStory }) {
  const labels = useMemo(() => story.years.map((y) => y.year.label), [story])
  const { active, opened, choose, toggle, setAll, focusOn } = useYearSelection(labels)
  return (
    <>
      {story.mode === 'empty' ? <div className="solo"><Headline story={story} /><Overview story={story} onChoose={choose} /><CompanyDetails story={story} /></div> : (
        <div className="spread">
          <Headline story={story} />
          <div className="chart-side"><YearChart story={story} active={active} onChoose={choose} /></div>
          <Overview story={story} onChoose={choose} />
          <div className="story-side">
            <YearStrip story={story} active={active} onChoose={choose} />
            <Chapters story={story} active={active} opened={opened} onToggle={toggle} onAll={setAll} onUnfold={focusOn} />
            <CompanyDetails story={story} />
          </div>
        </div>
      )}
      <DataNotes story={story} />
      <footer className="foot">
        {story.fileNote && <p>Note in the file: “{story.fileNote}”</p>}
        <p>Written by fixed rules from the filings alone. This isn’t financial or legal advice.</p>
      </footer>
    </>
  )
}

function Problem({ title, detail, onReset, onPick }: { title: string; detail: string; onReset: () => void; onPick: () => void }) {
  return (
    <div className="solo problem" role="alert">
      <h1>{title}</h1>
      <p className="lede">{detail}</p>
      <p>A file we can read looks like this:</p>
      <pre>{'{\n  "company": "Name of the company",\n  "filings": [\n    { "id": "S1001", "form": "Accounts", "filed": "2024-10-30",\n      "financial_year": "2023-24", "unit": "lakhs",\n      "revenue": 96.4, "profit": 4.1 }\n  ]\n}'}</pre>
      <p className="actions"><button type="button" className="button primary" onClick={onPick}>Try another file</button><button type="button" className="button" onClick={onReset}>Back to the example</button></p>
    </div>
  )
}
