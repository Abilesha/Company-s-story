import { useEffect, useRef } from 'react'
import type { CompanyStory } from '../../core'
import { columnGroups } from './scale'
import { figureSets, isLoss, yearInWords } from '../figures'

/** Phone and tablet companion to the chart: a thumb-sized strip that stays with the reader. */
export function YearStrip({ story, active, onChoose }: { story: CompanyStory; active: string | null; onChoose: (year: string) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const max = Math.max(1, ...story.years.flatMap(figureSets).map((s) => s.revenue ?? 0))
  useEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (on && row.current) row.current.scrollTo?.({ left: on.offsetLeft - row.current.clientWidth / 2 + on.clientWidth / 2 })
  }, [active])

  return (
    <nav className="year-strip" aria-label="Jump to a year">
      <div ref={row}>
        {columnGroups(story.years).map((group) => {
          const y = group[0]!
          return (
            <button key={y.year.label} type="button" className={`s-${y.status}`}
              aria-pressed={group.some((g) => g.year.label === active)} onClick={() => onChoose(y.year.label)}>
              <b>{figureSets(y).map((s, i, all) => <i key={i} className={y.status === 'comparable' && isLoss(s.profit) ? 'neg' : ''}
                style={{ width: 14 / all.length, height: y.status === 'missing' ? 24 : Math.max(3, ((s.revenue ?? 0) / max) * 24) }} />)}</b>
              <span aria-hidden="true">{y.year.label.slice(2)}</span>
              <span className="sr">{yearInWords(y)}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
