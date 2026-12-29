import { useState } from 'react'
import { shortFirstYear, shortYearNote, type CompanyStory, type Issue, type LedgerEntry } from '../core'
import { count, longDate } from '../core/format'
import { Source } from './Chapters'
import { Original } from './Original'
import { Prose } from './Prose'

const PAGE = 50
const ISSUES = 30

export function DataNotes({ story }: { story: CompanyStory }) {
  const notes = story.issues.filter((i) => i.severity === 'note')
  const { counts } = story
  const partial = shortFirstYear(story)
  const caution = (i: Issue) => (partial !== null && i.code === 'large-change' && story.years.some((y) => i.years.includes(y.year.label) && y.comparison?.against.label === partial) ? ` ${shortYearNote(partial)}` : '')
  const parts = [
    { n: counts.used - counts.flagged, label: 'used as filed', cls: 'p-used' },
    { n: counts.flagged, label: 'used, with a warning', cls: 'p-flagged' },
    { n: counts.replaced, label: 'replaced by a revision', cls: 'p-replaced' },
    { n: counts.repeats, label: counts.repeats === 1 ? 'repeat' : 'repeats', cls: 'p-repeat' },
    { n: counts.unreadable, label: 'unreadable', cls: 'p-unreadable' },
  ].filter((p) => p.n > 0)

  return (
    <section className="data" id="checks" aria-labelledby="checks-title">
      <div className="data-in">
        <h2 id="checks-title">What we checked in the data</h2>
        <p className="data-lede">We never correct a figure ourselves. A filing is replaced only by a later one marked as revised. Anything doubtful is still shown as filed, with the reason to check it, but it isn’t compared with other years.</p>

        {story.attention.length > 0 && <IssueList title="Check before you rely on it" issues={story.attention} check />}
        {notes.length > 0 && <IssueList title="Good to know" issues={notes} caution={caution} />}
        {story.issues.length === 0 && counts.total > 0 && <p className="all-clear">We found nothing unusual in this file.</p>}

        <h3 id="records">Where every record went</h3>
        {counts.total === 0 ? <p>The list of filings in this file is empty.</p> : <>
          <p className="tally-lead"><strong>{count(counts.total)}</strong> {counts.total === 1 ? 'record' : 'records'} in the file</p>
          <div className="tally" aria-hidden="true">{parts.map((p) => <i key={p.cls} className={p.cls} style={{ flexGrow: p.n }} />)}</div>
          <ul className="tally-key">{parts.map((p) => <li key={p.cls}><i className={p.cls} /><strong>{count(p.n)}</strong> {p.label}</li>)}</ul>
          <Records ledger={story.ledger} />
        </>}

        {story.unplaced.length > 0 && <>
          <h3>Filings without a year</h3>
          <p>These were kept, but they don’t say clearly enough when they belong.</p>
          <ul className="sources">{story.unplaced.map((f) => <Source key={f.key} filing={f} />)}</ul>
        </>}
      </div>
    </section>
  )
}

function IssueList({ title, issues, check = false, caution = () => '' }: { title: string; issues: Issue[]; check?: boolean; caution?: (i: Issue) => string }) {
  const [shown, setShown] = useState(ISSUES)
  return (
    <div className={`issues ${check ? 'is-check' : ''}`}>
      <h3>{title}</h3>
      <ul>
        {issues.slice(0, shown).map((i, n) => (
          <li key={n}>
            <h4><Prose>{i.title}</Prose></h4>
            {check && i.items && <ul className="lines">{i.items.map((t) => <li key={t}>{t}</li>)}</ul>}
            {check && <p><Prose>{i.handling}</Prose></p>}
            <details className="why">
              <summary>{check ? 'Why we flagged it' : 'What we found and did'}<span className="sr">: {i.title}</span></summary>
              {!check && i.items && <ul className="lines">{i.items.map((t) => <li key={t}>{t}</li>)}</ul>}
              <p><Prose>{i.detail + caution(i)}</Prose></p>
              {!check && <p className="handling"><strong>What we did:</strong> <Prose>{i.handling}</Prose></p>}
            </details>
          </li>
        ))}
      </ul>
      {shown < issues.length && <button type="button" className="button" onClick={() => setShown(shown + ISSUES)}>Show {Math.min(ISSUES, issues.length - shown)} more</button>}
    </div>
  )
}

const STATUS: Record<LedgerEntry['disposition'], string> = { used: 'Used', repeat: 'Repeat', replaced: 'Replaced', unreadable: 'Unreadable' }

function Records({ ledger }: { ledger: LedgerEntry[] }) {
  const [shown, setShown] = useState(PAGE)
  return (
    <details className="records">
      <summary>See all {count(ledger.length)} {ledger.length === 1 ? 'record' : 'records'}</summary>
      <ol>
        {ledger.slice(0, shown).map((l) => (
          <li key={l.index}>
            <div className="record-main"><strong>{l.form}</strong><span>{l.id}{l.filed ? `, filed ${longDate(l.filed)}` : ''}</span></div>
            <div className="record-status">
              <span className={`tag ${l.flagged ? 'check' : l.disposition}`}>{l.flagged ? 'Used, check' : STATUS[l.disposition]}</span>
              {l.disposition !== 'used' && <span>{l.reason}</span>}
            </div>
            <Original value={l.original} />
          </li>
        ))}
      </ol>
      {shown < ledger.length && <button type="button" className="button" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, ledger.length - shown)} more</button>}
    </details>
  )
}
