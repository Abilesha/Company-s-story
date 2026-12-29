import type { Fact, Filing, StoryYear } from '../types'
import { count, digitsFor, list, longDate, money, monthYear, plural, profitWords } from '../format'
import type { HighestSales } from '../finance/highest'
import { outcome, type Outcome } from '../finance/outcome'
import { driftTitle } from './chapters'
import { changeWords, higherWords } from './sentences'

export interface Overview { headline: string; shortHeadline: string; summary: string; facts: Fact[]; latest: StoryYear | null }

/** The ten-second version. Every branch is chosen by the figures, not by the company. */
export function overview(years: StoryYear[], filings: Filing[], tellsStory: boolean, highest: HighestSales): Overview {
  const usable = years.filter((y) => y.status === 'comparable')
  const latest = usable.at(-1) ?? null
  return { headline: headline(years, usable, tellsStory, highest), shortHeadline: headline(years, usable, tellsStory, highest, true), summary: summary(years, usable, highest), facts: facts(filings, years, latest), latest }
}

function headline(years: StoryYear[], usable: StoryYear[], tellsStory: boolean, highest: HighestSales, short = false): string {
  if (years.length === 0) return 'There is nothing to tell yet'
  if (usable.length === 0) return 'The filings don’t show how this company performed'
  if (!tellsStory) return 'Only one year of accounts can be compared, too few to show a trend'
  return `${finding(usable, highest, short)}${caveat(years, highest)}`
}

function finding(usable: StoryYear[], highest: HighestSales, short: boolean): string {
  const last = usable.at(-1)!
  const peak = usable.reduce((a, b) => (b.revenue! > a.revenue! ? b : a))
  const atHigh = last === highest.best
  // When a flagged figure is higher, the amount itself is used, and caveat() names the other one.
  const top = highest.holdsForAllReported ? 'the highest reported so far' : highest.higher.length > 0 ? money(last.revenue!) : 'the highest of the years we could compare'
  const setbacks = usable.filter((y) => y.label === 'setback')

  if (last.label === 'setback') {
    const loss = outcome(last.profit) === 'loss'
    if (atHigh) return `Sales rose to ${top}, but the latest accounts we could compare show a loss`
    return loss ? `Sales are below their ${peak.year.label} level and the latest accounts we could compare show a loss`
      : `Sales have fallen from their ${peak.year.label} level`
  }
  if (last.label === 'rebuilding') return `No loss in the latest accounts we could compare, but sales are below their ${peak.year.label} level`
  if (setbacks.length > 0 && atHigh && short) {
    const lead = highest.holdsForAllReported ? 'Highest reported sales so far' : highest.higher.length > 0 ? `Sales rose to ${top}` : 'Highest sales of the years we could compare'
    return `${lead}, after ${setbackWords(setbacks).replaceAll('reported ', '')}`
  }
  if (setbacks.length > 0) return atHigh
    ? `After ${setbackWords(setbacks)}, sales rose to ${top}`
    : `After ${setbackWords(setbacks)}, sales passed their earlier high, but are now below their ${peak.year.label} level`
  if (usable.slice(1).every((y) => y.label === 'growth')) return outcome(last.profit) === 'loss'
    ? 'Sales rose in every year we could compare, but the latest of them shows a loss'
    : 'Sales rose in every year we could compare'
  if (usable.slice(1).every((y) => y.label === 'steady')) {
    const from = usable[0]!.revenue!
    return driftTitle(from > 0 ? last.revenue! / from : null)
  }
  return atHigh ? `Sales have held steady or grown, to ${top}` : `Sales are below their ${peak.year.label} level`
}

function setbackWords(setbacks: StoryYear[]): string {
  const losses = setbacks.filter((y) => outcome(y.profit) === 'loss').length
  if (setbacks.length === 1) return `${losses ? 'a reported loss' : 'a fall in sales'} in ${setbacks[0]!.year.label}`
  return losses === setbacks.length ? `reported losses in ${count(losses)} years` : losses === 0 ? `falls in sales in ${count(setbacks.length)} years` : 'reported losses and falls in sales'
}

/** A finding must not hide a figure it leaves out: a higher one, or the most recent one. */
function caveat(years: StoryYear[], highest: HighestSales): string {
  const newest = years.findLast((y) => y.status !== 'missing')!
  const top = highest.higher[0]
  if (top) return `. ${top.year.start === newest.year.start ? 'The latest accounts report a higher' : 'A higher'} ${money(top.revenue)}${top.year.start === newest.year.start ? ',' : ` for ${top.year.label}`} ${top.disputed ? (top.year.start === newest.year.start ? 'but filings disagree' : 'is disputed') : (top.year.start === newest.year.start ? 'which is flagged' : 'is flagged')}`
  return newest.status === 'flagged' ? `. The latest accounts, for ${newest.year.label}, are flagged` : ''
}

function summary(years: StoryYear[], usable: StoryYear[], highest: HighestSales): string {
  if (years.length === 0) return 'This file opened correctly but holds no filings we can place in a year.'
  if (usable.length === 0) return `No year has a sales figure suitable for comparison. The events that were filed are listed below.${leftOut(years)}`
  const first = usable[0]!
  const last = usable.at(-1)!
  if (first === last) return `In ${last.year.label} the company reported sales of ${money(last.revenue!)}${last.profit === null ? '' : ` and ${profitWords(last.profit)}`}.${leftOut(years)}`
  const d = digitsFor(first.revenue, last.revenue)
  const lead = first.revenue! > 0
    ? `Reported sales ${changeWords(last.revenue! / first.revenue!)}: ${money(first.revenue!, d)} in ${first.year.label}, ${money(last.revenue!, d)} in ${last.year.label}.`
    : `Reported sales went from nothing in ${first.year.label} to ${money(last.revenue!)} in ${last.year.label}.`
  return `${lead}${resultsInWords(usable)}${leftOut(years)}${highest.higher.length > 1 ? higherWords(highest) : ''}`
}

/** How the comparable years turned out. Every year is counted once, by the same rule as its own sentence. */
function resultsInWords(usable: StoryYear[]): string {
  const known = usable.filter((y) => y.profit !== null)
  if (known.length === 0) return ''
  const n = (o: Outcome) => known.filter((y) => outcome(y.profit) === o).length
  const [profits, losses, even] = [n('profit'), n('loss'), n('break-even')]
  const scope = `we could compare${known.length < usable.length ? ' that give a profit figure' : ''}`
  const every = known.length === 1 ? `in ${known[0]!.year.label}, the only comparable year with a profit figure` : known.length === 2 ? `in both years ${scope}` : `in all ${count(known.length)} years ${scope}`
  if (profits === known.length) return ` It reported a profit ${every}.`
  if (losses === known.length) return ` It reported a loss ${every}.`
  if (even === known.length) return ` It broke even ${every}, with neither a profit nor a loss.`
  if (even === 0) return ` It reported a loss in ${count(losses)} of the ${count(known.length)} years ${scope}.`
  const parts = [profits && `reported a profit in ${count(profits)}`, losses && `a loss in ${count(losses)}`, `broke even in ${count(even)}`].filter((p) => typeof p === 'string')
  return ` Of the ${count(known.length)} years ${scope}, it ${list(parts)}.`
}

const NAMED = 3

/** Why fewer years are compared than the history covers. Empty when every year is used. */
function leftOut(years: StoryYear[]): string {
  const missing = years.filter((y) => y.status === 'missing')
  const flagged = years.filter((y) => y.status === 'flagged')
  const total = missing.length + flagged.length
  if (total === 0) return ''
  const named = (ys: StoryYear[]) => (ys.length <= NAMED ? list(ys.map((y) => y.year.label)) : `${ys.length} years`)
  const reasons: string[] = []
  if (missing.length > 0) reasons.push(`${named(missing)} ${missing.length === 1 ? 'has' : 'have'} no accounts in this file`)
  const [only] = flagged
  if (flagged.length === 1) reasons.push(only!.versions.length > 0 ? `the filings for ${only!.year.label} disagree`
    : only!.revenue === null ? `the figures for ${only!.year.label} can’t be read clearly`
    : `the ${only!.revenue < 0 ? 'negative figure' : money(only!.revenue)} reported for ${only!.year.label} is flagged`)
  else if (flagged.length > 1) reasons.push(`the figures for ${named(flagged)} are flagged`)
  return ` The history covers ${plural(years.length, 'year')}, ${years[0]!.year.label} to ${years.at(-1)!.year.label}, but we left out ${count(total)}: ${reasons.join(', and ')}.`
}

function facts(filings: Filing[], years: StoryYear[], latest: StoryYear | null): Fact[] {
  const out: Fact[] = []
  const born = filings.find((f) => f.kind === 'incorporation')
  if (born?.filed) out.push({ label: 'Incorporation filed', value: monthYear(born.filed), detail: born.amount !== null ? `with ${money(born.amount)} of capital` : `on ${longDate(born.filed)}` })
  if (!latest) return out
  const newer = years.some((y) => y.status === 'flagged' && y.year.start > latest.year.start)
  out.push({ label: `Sales, ${latest.year.label}`, value: money(latest.revenue!), detail: newer ? 'latest accounts we didn’t flag' : 'from the latest accounts' })
  if (latest.profit !== null) out.push({
    label: `${outcome(latest.profit) === 'loss' ? 'Loss' : 'Profit'}, ${latest.year.label}`, value: money(latest.profit), detail: marginWords(latest.margin),
  })
  return out
}

/** A profit margin in plain words, without suggesting it is cash. */
export function marginWords(margin: number | null): string {
  if (margin === null) return ''
  if (margin === 0) return 'broke even, with no profit or loss'
  const per = Math.abs(margin) * 100
  return `${per < 1 ? 'less than ₹1' : `about ₹${count(Math.round(per))}`} of reported ${margin < 0 ? 'loss' : 'profit'} for every ₹100 of sales`
}
