import type { CompanyStory } from '../core'
import { Prose } from './Prose'

export function Headline({ story }: { story: CompanyStory }) {
  return (
    <header className="headline">
      <p className="company">{story.company}</p>
      <h1><Prose>{story.headline}</Prose></h1>
    </header>
  )
}

export function Overview({ story, onChoose }: { story: CompanyStory; onChoose: (year: string) => void }) {
  return (
    <section className="overview" aria-label="In short">
      <p className="lede"><Prose>{story.summary}</Prose></p>
      {story.facts.length > 0 && (
        <dl className="facts">
          {story.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}<small>{f.detail}</small></dd></div>)}
        </dl>
      )}
      {story.attention.length > 0 && (
        <div className="attention">
          <h2>Worth your attention</h2>
          <ul>
            {story.attention.slice(0, 4).map((i) => (
              <li key={i.code + i.title}>
                {i.years[0]
                  ? <button type="button" onClick={() => onChoose(i.years[0]!)}><span><Prose>{i.title}</Prose></span><small aria-hidden="true">{i.years[0]}</small></button>
                  : <a href="#checks">{i.title}</a>}
                {i.items && <div className="attention-more">{i.items.map((t) => <p key={t}>{t}</p>)}<p>{i.detail}</p></div>}
              </li>
            ))}
          </ul>
          {story.attention.length > 4 && <a className="more" href="#checks">See all {story.attention.length} things to check</a>}
        </div>
      )}
    </section>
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
