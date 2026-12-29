import { useState } from 'react'
import { shortFirstYear, shortYearNote, type CompanyStory, type Filing, type Segment, type StoryYear } from '../core'
import { longDate } from '../core/format'
import { figureSets, isLoss, profitText, salesText, setDigits } from './figures'
import { Illustration } from './Illustration'
import { Original } from './Original'
import { Prose } from './Prose'

/** Beyond this many years, older ones start folded away. */
const RECENT = 10
const LONG = 15

interface Props { story: CompanyStory; active: string | null; opened: ReadonlySet<string>; onToggle: (year: string) => void; onAll: (open: boolean) => void; onUnfold: (year: string) => void }

export function Chapters({ story, active, opened, onToggle, onAll, onUnfold }: Props) {
  const [unfolded, setUnfolded] = useState(false)
  const cut = story.years.length > LONG ? story.years.length - RECENT : 0
  const older = story.years.slice(0, cut)
  // Choosing an older year in the chart unfolds them, otherwise there would be nothing to scroll to.
  const open = cut === 0 || unfolded || older.some((y) => opened.has(y.year.label))
  const allOpen = story.years.every((y) => opened.has(y.year.label))
  const partial = shortFirstYear(story)
  /** Said wherever a figure is compared with a first year that may be short. */
  const caution = (y: StoryYear) => (partial !== null && y.comparison?.against.label === partial ? shortYearNote(partial) : null)
  const visible = new Set(open ? story.years : story.years.slice(cut))

  return (
    <section className="chapters" aria-label="The story, year by year">
      <div className="chapters-head">
        <h2>Year by year</h2>
        <button type="button" className="link" onClick={() => { setUnfolded(true); onAll(!allOpen) }}>{allOpen ? 'Close all years' : 'Open all years'}</button>
      </div>
      {!open && (
        <button type="button" className="unfold" onClick={() => { setUnfolded(true); onUnfold(older[0]!.year.label) }}>
          Show {older.length} earlier years<span>{older[0]!.year.label} to {older.at(-1)!.year.label}</span>
        </button>
      )}
      {story.segments.map((s) => {
        const years = s.years.filter((y) => visible.has(y))
        return years.length === 0 ? null : (
          <Chapter key={s.id} segment={s} caution={caution(s.years[0]!)}>
            {years.length < s.years.length && <p className="quiet">This chapter began in {s.years[0]!.year.label}.</p>}
            {quietRuns(years).map((run) => run.length > 1
              ? <QuietGap key={run[0]!.year.label} years={run} />
              : <Year key={run[0]!.year.label} year={run[0]!} active={active === run[0]!.year.label} open={opened.has(run[0]!.year.label)} caution={caution(run[0]!)} onToggle={onToggle} />)}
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
    <article className="year is-missing" tabIndex={-1} id={`year-${years[0]!.year.label}`}>
      <h4>{years[0]!.year.label} to {years.at(-1)!.year.label}</h4>
      <p>This file has nothing at all for these {years.length} years, so we can’t say how the company did.</p>
    </article>
  )
}

/** With one year in the chapter, these two summaries say what the line below already shows. */
const repeatsItsYear = (s: Segment) => s.years.length === 1 && (s.kind === 'start' || s.kind === 'setback')

function Chapter({ segment: s, caution, children }: { segment: Segment; caution: string | null; children: React.ReactNode }) {
  return (
    <section className={`chapter c-${s.kind}`} aria-label={`${s.title}, ${s.years[0]!.year.label}${s.years.length > 1 ? ` to ${s.years.at(-1)!.year.label}` : ''}`}>
      <header>
        <Illustration kind={s.kind} />
        <div><h3 className="chapter-title">{s.title}</h3>{(!repeatsItsYear(s) || caution) && <p><Prose>{[repeatsItsYear(s) ? null : s.summary, caution].filter(Boolean).join(' ')}</Prose></p>}</div>
      </header>
      {children}
    </section>
  )
}

/** One line per year. Everything behind it opens in place. A doubt about the year is never hidden. */
function Year({ year: y, active, open, caution, onToggle }: { year: StoryYear; active: boolean; open: boolean; caution: string | null; onToggle: (year: string) => void }) {
  const label = y.year.label
  const checks = y.issues.filter((i) => i.severity === 'check' && i.code !== 'missing-accounts')
  const shortFirst = y.issues.find((i) => i.code === 'short-year')
  const also = alsoFiled(y)
  return (
    <article id={`year-${label}`} className={`year is-${y.status} ${active ? 'active' : ''}`} aria-label={label}>
      <h4>
        <button type="button" className="year-row" aria-expanded={open} aria-controls={`more-${label}`} onClick={() => onToggle(label)}>
          <span className="year-name">{label}</span>
          {y.status === 'missing' ? <span className="year-gap">No accounts in this file</span> : (
            <span className="year-sets">{figureSets(y).map((s, i, sets) => (
              <span className="year-figures" key={i}>
                <span><small>{s.id ? `${s.id} sales` : 'Sales'}</small> {salesText(s.revenue, setDigits(sets, 'revenue'))}</span>
                <span className={isLoss(s.profit) ? 'is-loss' : ''}><small>{isLoss(s.profit) ? 'Loss' : 'Profit'}</small> {profitText(s.profit, setDigits(sets, 'profit'))}</span>
              </span>
            ))}</span>
          )}
          <i className="chevron" aria-hidden="true" />
        </button>
      </h4>
      {!open && (checks.length > 0 || shortFirst || also) && (
        <div className="year-hints">
          {checks.map((i) => <p key={i.title} className="hint-check"><span><Prose>{i.title}</Prose></span></p>)}
          {shortFirst && <p>May cover less than a full year</p>}
          {also && <p>Also filed: {also}</p>}
        </div>
      )}
      {open && (
        <div className="year-more" id={`more-${label}`}>
          <p className="sentence"><Prose>{y.sentence}</Prose></p>
          {y.label === 'start' && <p className="quiet">Later years are compared with these.</p>}
          {caution && <p className="quiet"><Prose>{caution}</Prose></p>}
          {shortFirst && <p className="quiet">{shortFirst.detail}</p>}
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
          {y.filings.length > 0 && <>
            <h5>{y.filings.length === 1 ? 'The filing' : `The ${y.filings.length} filings`} behind this</h5>
            <ul className="sources" id={`sources-${label}`}>{y.filings.map((f) => <Source key={f.key} filing={f} />)}</ul>
          </>}
        </div>
      )}
    </article>
  )
}

const ALSO: Partial<Record<Filing['kind'], string>> = {
  'incorporation': 'incorporation', 'share-allotment': 'new shares', 'loan-registered': 'loan registered', 'loan-repaid': 'loan repaid',
  'director-left': 'director left', 'director-joined': 'director joined',
}

/** A closed year still says that something other than accounts happened in it. Flagged events have their own line. */
function alsoFiled(y: StoryYear): string {
  const flagged = new Set(y.events.filter((e) => e.flagged).map((e) => e.filingKey))
  return [...new Set(y.filings.filter((f) => !flagged.has(f.key)).map((f) => ALSO[f.kind]).filter((t) => t !== undefined))].join(', ')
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
