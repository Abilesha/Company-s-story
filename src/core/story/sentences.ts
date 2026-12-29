import type { Filing, Issue, StoryEvent, YearFigures } from '../types'
import type { HighestSales } from '../finance/highest'
import { RULES } from '../finance/rules'
import { outcome } from '../finance/outcome'
import { count, digitsFor, list, money, plural, profitWords } from '../format'

/**
 * A whole percentage, unless rounding would carry it over the 10% line that separates
 * "steady" from growth or a fall. Then it keeps a decimal, so 9.7% never reads as 10%
 * beside "less than 10%". Only the wording changes, never the comparison.
 */
export function percentWords(change: number): string {
  const pct = change * 100
  const limit = RULES.growth * 100
  if (change < RULES.growth && Math.round(pct) >= limit) return Number(pct.toFixed(1)) >= limit ? `just under ${limit}%` : `${pct.toFixed(1)}%`
  if (pct < 100 && Math.round(pct) === 100) return 'more than 99%'
  return `${Math.round(pct)}%`
}

/** "rose 48%", "fell 8%", "more than doubled", "grew to about 5.2 times the earlier level". */
export function changeWords(ratio: number): string {
  const change = Math.abs(ratio - 1)
  const pct = percentWords(change)
  if (ratio >= 3) return `grew to about ${count(ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10)} times the earlier level`
  if (ratio > 2.04) return 'more than doubled'
  if (ratio >= 1.96) return 'about doubled'
  if (pct === '0%') return 'stayed about the same'
  return `${ratio > 1 ? 'rose' : 'fell'} ${pct}`
}

function profitSentence(now: number, before: number | null): string {
  const d = digitsFor(now, before)
  if (outcome(now) === 'break-even' && before !== 0) return `It broke even, with neither a profit nor a loss${before === null ? '' : `, after ${profitWords(before, d)}`}.`
  if (before === null) return `It reported ${profitWords(now, d)}.`
  if (now < 0 && before >= 0) return `It reported ${profitWords(now, d)}, after ${profitWords(before, d)}. The filings don’t say why.`
  if (now < 0) return now < before ? `The reported loss widened from ${money(before, d)} to ${money(now, d)}.` : `It still reported ${profitWords(now, d)}, smaller than the ${money(before, d)} before.`
  if (before < 0) return `It moved from ${profitWords(before, d)} to ${profitWords(now, d)}.`
  if (now === before) return `Profit was unchanged at ${money(now, d)}.`
  return `Profit ${now > before ? 'rose' : 'fell'} from ${money(before, d)} to ${money(now, d)}.`
}

export function yearSentence(y: YearFigures): string {
  if (y.status === 'missing') return 'This file has no accounts for this year, so we can’t say whether it went well or badly.'
  if (y.versions.length > 0) return `The accounts on file for this year disagree, and nothing says which is right. ${y.versions.length === 2 ? 'We show both and choose neither' : 'We show them all and choose none'}.`
  if (y.status === 'flagged') {
    const a = y.filing!.accounts!
    return y.revenue === null
      ? `The accounts give sales as “${a.revenueAsFiled}”, which we can’t turn into a figure.`
      : `The accounts report sales of ${y.revenue < 0 ? 'minus ' : ''}${money(y.revenue)}. We show that as filed, but it needs checking, so we don’t compare it with other years.`
  }
  const c = y.comparison
  if (!c) return `The first accounts we have show sales of ${money(y.revenue!)}${y.profit === null ? '' : ` and ${profitWords(y.profit)}`}.`
  const d = digitsFor(c.previousRevenue, y.revenue)
  const since = c.consecutive ? '' : `Against ${c.against.label}, the last year we could compare, `
  const sales = c.ratio === null
    ? (y.revenue! > 0 ? `sales began, reaching ${money(y.revenue!)}` : 'there were still no sales')
    : `sales ${changeWords(c.ratio)}, from ${money(c.previousRevenue, d)} to ${money(y.revenue!, d)}`
  const first = since ? since + sales : sales[0]!.toUpperCase() + sales.slice(1)
  return `${first}.${y.profit === null ? ' No profit figure was given.' : ` ${profitSentence(y.profit, c.previousProfit)}`}`
}

export function eventFor(f: Filing, issues: Issue[], previousHolders: { n: number; year: string } | null): StoryEvent | null {
  const text = eventText(f, previousHolders)
  if (!text) return null
  return { filingKey: f.key, filed: f.filed, text, flagged: issues.some((i) => i.severity === 'check' && i.filingKeys.includes(f.key)) }
}

function eventText(f: Filing, previous: { n: number; year: string } | null): string | null {
  const amount = f.amount === null ? null : money(f.amount)
  const lender = f.lender ? ` from ${f.lender}` : ''
  switch (f.kind) {
    case 'accounts': return null
    case 'incorporation':
      return f.directors.length === 0 ? `The company’s incorporation was filed${amount ? `, with ${amount} of starting capital` : ''}.`
        : `The incorporation names ${list(f.directors)} as ${f.directors.length === 1 ? 'director' : 'directors'}${amount ? `, with ${amount} of starting capital` : ''}.`
    case 'annual-return':
      if (f.shareholders === null) return 'An annual return was filed without a readable number of shareholders.'
      return `${plural(f.shareholders, 'shareholder')}${previous && previous.n !== f.shareholders ? `, ${f.shareholders > previous.n ? 'up' : 'down'} from ${count(previous.n)} in ${previous.year}` : ' on record'}.`
    case 'share-allotment':
      return `The company ${amount ? `raised ${amount} by issuing` : 'issued'} ${f.shares === null ? 'new shares' : plural(f.shares, 'new share')}${amount && f.shares ? `, about ${money(f.amount! / f.shares)} each on average` : ''}.`
    case 'loan-registered': return `A ${amount ? `${amount} ` : ''}loan${lender} was registered.`
    case 'loan-repaid': return `A ${amount ? `${amount} ` : ''}loan${lender} was marked as repaid.`
    case 'director-left': return `${f.person ?? 'A director'} left the board.`
    case 'director-joined': return `${f.person ?? 'A new director'} joined the board.`
    case 'other': return `A “${f.form}” filing was recorded.`
  }
}

/** Names any higher figure that was left out, in the same breath as the claim it limits. */
export function higherWords(h: HighestSales): string {
  if (h.higher.length === 0) return h.holdsForAllReported ? '' : ' Another year has a figure we can’t read, so we can’t compare it.'
  const named = h.higher.slice(0, 3).map((f) => `${money(f.revenue)} for ${f.year.label}, which is ${f.disputed ? 'disputed' : 'flagged'}`)
  return ` The filings also report ${list(named)}.`
}
