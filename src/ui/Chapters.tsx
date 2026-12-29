import { useState } from 'react'
import type { CompanyStory, Filing, Segment, StoryYear } from '../core'
import { longDate } from '../core/format'
import { figureSets, isLoss, profitText, salesText, setDigits } from './figures'
import { Illustration } from './Illustration'
import { Original } from './Original'
import { Prose } from './Prose'

/** Beyond this many years, older ones start folded away. */
const RECENT = 10
const LONG = 15

interface Props { story: CompanyStory; active: string | null; opened: ReadonlySet<string>; onToggle: (year: string) => void }

export function Chapters({ story, active, opened, onToggle }: Props) {
  const [unfolded, setUnfolded] = useState(false)
  const cut = story.years.length > LONG ? story.years.length - RECENT : 0
  const older = story.years.slice(0, cut)
  // Choosing an older year in the chart unfolds them, otherwise there would be nothing to scroll to.
  const open = cut === 0 || unfolded || older.some((y) => opened.has(y.year.label))
  const visible = new Set(open ? story.years : story.years.slice(cut))

  return (
    <section className="chapters" aria-label="The story, year by year">
      {!open && (
        <button type="button" className="unfold" onClick={() => setUnfolded(true)}>
          Show {older.length} earlier years<span>{older[0]!.year.label} to {older.at(-1)!.year.label}</span>
        </button>
      )}
      {story.segments.map((s) => {
        const years = s.years.filter((y) => visible.has(y))
        return years.length === 0 ? null : (
          <Chapter key={s.id} segment={s}>
            {years.length < s.years.length && <p className="quiet">This chapter began in {s.years[0]!.year.label}.</p>}
            {quietRuns(years).map((run) => run.length > 1
              ? <QuietGap key={run[0]!.year.label} years={run} />
              : <Year key={run[0]!.year.label} year={run[0]!} active={active === run[0]!.year.label} open={opened.has(run[0]!.year.label)} onToggle={onToggle} />)}
          </Chapter>
        )
      })}
    </section>
  )
}

/** Long runs of years with nothing filed at all become one line. */
function quietRuns(years: StoryYear[]): StoryYear[][] {
  const out: StoryYear[][] = []
  for (const y of years) {
    const last = out.at(-1)
    if (last && y.filings.length === 0 && last[0]!.filings.length === 0) last.push(y)
    else out.push([y])
  }
  return out.flatMap((run) => (run.length > 3 ? [run] : run.map((y) => [y])))
}

function QuietGap({ years }: { years: StoryYear[] }) {
  return (
    <article className="year is-missing" id={`year-${years[0]!.year.label}`}>
      <h3>{years[0]!.year.label} to {years.at(-1)!.year.label}</h3>
      <p>This file has nothing at all for these {years.length} years, so we can’t say how the company did.</p>
    </article>
  )
}

function Chapter({ segment: s, children }: { segment: Segment; children: React.ReactNode }) {
  return (
    <section className={`chapter c-${s.kind}`} aria-label={`${s.title}, ${s.years[0]!.year.label}${s.years.length > 1 ? ` to ${s.years.at(-1)!.year.label}` : ''}`}>
      <header>
        <Illustration kind={s.kind} />
        <div><h2>{s.title}</h2><p><Prose>{s.summary}</Prose></p></div>
      </header>
      {children}
    </section>
  )
}

function Year({ year: y, active, open, onToggle }: { year: StoryYear; active: boolean; open: boolean; onToggle: (year: string) => void }) {
  const label = y.year.label
  const checks = y.issues.filter((i) => i.severity === 'check' && i.code !== 'missing-accounts')
  const shortFirst = y.issues.find((i) => i.code === 'short-year')
  return (
    <article id={`year-${label}`} className={`year is-${y.status} ${active ? 'active' : ''}`} aria-label={label}>
      <h3>{label}</h3>
      <p className="sentence"><Prose>{y.sentence}</Prose></p>
      {shortFirst && <p className="quiet">{shortFirst.detail}</p>}
      {y.status !== 'missing' && figureSets(y).map((s, i, sets) => (
        <dl className="figures" key={i}>
          {s.id && <div><dt>Filing</dt><dd>{s.id}</dd></div>}
          <div><dt>Sales</dt><dd>{salesText(s.revenue, setDigits(sets, 'revenue'))}</dd></div>
          <div><dt>{isLoss(s.profit) ? 'Loss' : 'Profit'}</dt><dd className={isLoss(s.profit) ? 'is-loss' : ''}>{profitText(s.profit, setDigits(sets, 'profit'))}</dd></div>
        </dl>
      ))}
      {y.events.length > 0 && (
        <ul className="events">
          {y.events.map((e) => (
            <li key={e.filingKey}>
              <time dateTime={e.filed ?? undefined}>{e.filed ? `Filed ${longDate(e.filed).replace(/ (\w{3})\w* \d+$/, ' $1')}` : 'No date'}</time>
              <span><Prose>{e.text}</Prose>{e.flagged && <span className="tag check">Check</span>}</span>
            </li>
          ))}
        </ul>
      )}
      {checks.map((i) => <p key={i.title} className="flag"><strong><Prose>{i.title}</Prose>.</strong> {i.items?.map((t) => <span key={t} className="line">{t}</span>)}<Prose>{`${i.detail} ${i.handling}`}</Prose></p>)}
      {y.filings.length > 0 && (
        <>
          <button type="button" className="sources-toggle" aria-expanded={open} aria-controls={`sources-${label}`} onClick={() => onToggle(label)}>
            {open ? 'Hide' : 'See'} the {y.filings.length === 1 ? 'filing' : `${y.filings.length} filings`} behind this
          </button>
          {open && <ul className="sources" id={`sources-${label}`}>{y.filings.map((f) => <Source key={f.key} filing={f} />)}</ul>}
        </>
      )}
    </article>
  )
}

export function Source({ filing: f }: { filing: Filing }) {
  return (
    <li>
      <p><strong>{f.form}</strong> {f.id}<span>{f.filed ? `Filed ${longDate(f.filed)}` : `Filing date unclear${f.filedAsWritten ? `: “${f.filedAsWritten}”` : ''}`}</span></p>
      {f.accounts && <p className="as-filed">As filed: sales {f.accounts.revenueAsFiled}, profit {f.accounts.profitAsFiled}</p>}
      <Original value={f.original} />
    </li>
  )
}
