import { useId, useState } from 'react'
import { highlights, shortFirstYear, shortReason, shortYearNote, type CompanyStory, type Issue } from '../core'
import { Prose } from './Prose'

export function Headline({ story }: { story: CompanyStory }) {
  return (
    <header className="headline">
      <p className="company">{story.company}</p>
      <h1><Prose>{story.shortHeadline}</Prose></h1>
    </header>
  )
}

/** Long lists of checks stay short here. The rest are one link away. */
const FIRST = 4

export function Overview({ story, onChoose }: { story: CompanyStory; onChoose: (year: string) => void }) {
  const figures = highlights(story)
  const partial = shortFirstYear(story)
  const startsPartial = partial !== null && partial === story.years.find((y) => y.status === 'comparable')?.year.label && figures.length > 0
  const compared = story.years.filter((y) => y.status === 'comparable').length
  return (
    <section className="overview" aria-label="In short">
      {figures.length === 0 ? <p className="lede"><Prose>{story.summary}</Prose></p> : <>
        <dl className="highlights">
          {figures.map((f) => <div key={f.label}><dt><Prose>{f.label}</Prose></dt><dd>{f.value}<small><Prose>{f.detail}</Prose></small>{f.note && <small><Prose>{f.note}</Prose></small>}</dd></div>)}
        </dl>
        <details className="in-words"><summary>Read this as a paragraph</summary><p><Prose>{`${story.headline}. ${story.summary}${startsPartial ? ` ${shortYearNote(partial)}` : ''}`}</Prose></p></details>
      </>}
      {story.attention.length > 0 && (
        <div className="attention">
          <h2>Check before you rely on this</h2>
          {compared < story.years.length && compared > 0 && <p>We could compare {compared} of the {story.years.length} years.</p>}
          <ul>
            {story.attention.slice(0, FIRST).map((i) => <Warning key={i.code + i.title} issue={i} story={story} onChoose={onChoose} />)}
          </ul>
          {story.attention.length > FIRST && <a className="more" href="#checks">See all {story.attention.length} things to check</a>}
        </div>
      )}
    </section>
  )
}

/** The reason opens where the warning is. Going to the year is a separate choice. */
function Warning({ issue: i, story, onChoose }: { issue: Issue; story: CompanyStory; onChoose: (year: string) => void }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const label = i.years[0]
  const filed = story.years.some((y) => y.year.label === label && y.filings.length > 0)
  return (
    <li>
      <button type="button" className="warning" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span><Prose>{!label || i.title.includes(label) ? i.title : `${i.title}, ${label}`}</Prose></span><small aria-hidden="true">{open ? 'Close' : 'See why'}</small>
      </button>
      <div id={id} className="warning-more" hidden={!open}>
        <p><Prose>{shortReason(i)}</Prose></p>
        {label
          ? <button type="button" className="link" onClick={() => onChoose(label)}>Go to {label}{filed && ' and its filings'}</button>
          : <a className="link" href="#checks">Go to the data checks</a>}
      </div>
    </li>
  )
}

export function CompanyDetails({ story }: { story: CompanyStory }) {
  return (
    <section className="details" aria-labelledby="details-title">
      <h2 id="details-title">Company details</h2>
      <dl>{story.details.map((d) => <div key={d.label}><dt>{d.label}</dt><dd><Prose>{d.value}</Prose></dd></div>)}</dl>
    </section>
  )
}
