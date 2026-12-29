import type { StoryYear } from '../../core'
import { moneyShort } from '../../core/format'
import { figureSets, isLoss, profitText, salesText, setDigits } from '../figures'

/** The selected year in figures. It takes the place of a tooltip, so it also works on touch. */
export function Readout({ year: y }: { year: StoryYear }) {
  const sets = figureSets(y)
  const only = sets[0]!
  const either = (pick: 'revenue' | 'profit') => sets.map((s) => (s[pick] === null ? 'unclear' : moneyShort(s[pick], setDigits(sets, pick)))).join(' or ')
  return (
    <div className="readout" data-testid="readout">
      <h2>{y.year.label}{y.status === 'flagged' && <span className="tag check">{sets.length > 1 ? 'Filings disagree' : 'Needs checking'}</span>}{y.caption && <small>{y.caption}</small>}</h2>
      {y.status === 'missing' ? <p className="readout-gap">No accounts on file. This doesn’t mean a bad year.</p> : sets.length > 1 ? (
        <dl>
          <div><dt>Sales</dt><dd>{either('revenue')}</dd></div>
          <div><dt>{sets.some((s) => isLoss(s.profit)) ? 'Profit or loss' : 'Profit'}</dt><dd>{either('profit')}</dd></div>
        </dl>
      ) : (
        <dl>
          <div><dt>Sales</dt><dd>{salesText(only.revenue)}</dd></div>
          <div><dt>{isLoss(only.profit) ? 'Loss' : 'Profit'}</dt><dd className={isLoss(only.profit) ? 'is-loss' : ''}>{profitText(only.profit)}</dd></div>
        </dl>
      )}
    </div>
  )
}
