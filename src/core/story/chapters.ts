import type { Segment, SegmentKind, StoryYear, YearFigures, YearLabel } from '../types'
import { count, digitsFor, list, money } from '../format'
import type { HighestSales } from '../finance/highest'
import { outcome, type Outcome } from '../finance/outcome'
import { RULES } from '../finance/rules'
import { changeWords, higherWords } from './sentences'

const kindOf = (y: StoryYear): SegmentKind => (y.status === 'comparable' ? y.label! : y.status)
const lossYears = (run: YearFigures[]) => run.filter((y) => outcome(y.profit) === 'loss')

/**
 * Chapters are a result, not a template: neighbouring years with the same label join up.
 * The labels only do the grouping. Readers see headings built from the figures.
 * Missing and flagged years always stand between chapters, never inside one.
 */
export function buildSegments(years: StoryYear[], tellsStory: boolean, highest: HighestSales): Segment[] {
  const runs: StoryYear[][] = []
  for (const y of years) {
    const run = runs.at(-1)
    const joins = run && (tellsStory ? kindOf(run[0]!) === kindOf(y) : (run[0]!.status === 'missing') === (y.status === 'missing'))
    if (joins) run.push(y)
    else runs.push([y])
  }
  let lastChapter: SegmentKind | null = null
  return runs.map((run) => {
    const kind: SegmentKind = tellsStory || run[0]!.status === 'missing' ? kindOf(run[0]!) : 'timeline'
    // Equal neighbours have already joined up, so a repeated label means there is a year in
    // between that we left out. The heading must not suggest an unbroken run.
    const resumes = kind === lastChapter
    if (kind !== 'missing' && kind !== 'flagged') lastChapter = kind
    return { id: `${kind}-${run[0]!.year.start}`, kind, years: run, ...words(kind, run, resumes, highest, years) }
  })
}

type Words = Pick<Segment, 'title' | 'shortTitle' | 'summary'>

function words(kind: SegmentKind, run: StoryYear[], resumes: boolean, highest: HighestSales, years: StoryYear[]): Words {
  if (kind === 'missing') return {
    title: run.length === 1 ? 'A year we can’t see' : `${run.length} years we can’t see`, shortTitle: 'No accounts',
    summary: 'A gap in the records, not a verdict on the business.',
  }
  if (kind === 'flagged') return {
    title: run.length === 1 ? 'A year to double-check' : 'Years to double-check', shortTitle: 'Check',
    summary: 'Accounts exist and we show what they report, but the figures aren’t suitable for comparing with other years.',
  }
  if (kind === 'timeline') return {
    title: 'What the filings show', shortTitle: 'On file',
    summary: 'There are too few comparable accounts to describe a trend, so here are the facts in order.',
  }
  const between = leftOutBetween(run, years)
  if (resumes && kind !== 'setback' && highest.best === run.at(-1)) return {
    // Over several years only the last one is the highest, so the heading says sales reached it.
    title: run.length === 1 ? highestWords(highest) : `Sales reached the ${highestWords(highest).replace(/^H/, 'h').replace(' sales', '')}`,
    shortTitle: run.length === 1 ? 'Highest' : 'Sales up',
    summary: `Sales ${changeOver(run)}.${between}${higherWords(highest)}`,
  }
  const w = describe(kind, run, highest)
  return { ...w, summary: `${w.summary}${between}` }
}

export const highestWords = (h: HighestSales): string =>
  h.holdsForAllReported ? 'Highest reported sales so far' : 'Highest of the years we could compare'

const base = (run: StoryYear[]) => run[0]!.comparison
const overall = (run: StoryYear[]): number | null => {
  const from = base(run)?.previousRevenue
  return from ? run.at(-1)!.revenue! / from : null
}

function changeOver(run: StoryYear[]): string {
  const ratio = overall(run)
  const last = run.at(-1)!
  return ratio === null ? `reached ${money(last.revenue!)}` : `${changeWords(ratio)} between ${base(run)!.against.label} and ${last.year.label}`
}

function describe(kind: YearLabel, run: StoryYear[], highest: HighestSales): Words {
  const last = run.at(-1)!
  const losses = lossYears(run).length
  const hadLoss = base(run)?.previousProfit !== null && base(run)?.previousProfit !== undefined && base(run)!.previousProfit! < 0
  const backToProfit = hadLoss && outcome(run[0]!.profit) === 'profit'

  switch (kind) {
    case 'start': {
      const o = outcome(run[0]!.profit)
      const result = { profit: 'a reported profit', loss: 'a reported loss', 'break-even': 'neither profit nor loss', unknown: 'sales only' }[o]
      return { title: `First accounts: ${result}`, shortTitle: 'First', summary: 'The earliest accounts on file. Later years are compared with these.' }
    }
    case 'growth': return {
      title: `Sales grew to ${money(last.revenue!)}`, shortTitle: 'Sales up',
      summary: `Sales ${changeOver(run)}${resultsOver(run)}`,
    }
    case 'recovery': {
      // An earlier figure we set aside may be higher, so "earlier high" would be too strong.
      const doubt = highest.setAside.some((f) => f.year.start < last.year.start && (f.revenue === null || f.revenue >= run[0]!.revenue!))
      const sales = doubt ? 'above the earlier years we could compare' : 'past their earlier high'
      return { title: backToProfit ? `Back to profit, with sales ${sales}` : `Sales rose ${sales}`, shortTitle: 'Sales up', summary: `Sales ${changeOver(run)}.` }
    }
    case 'rebuilding': return {
      title: backToProfit ? 'Back to profit, with sales below their earlier high' : 'Sales still below their earlier high', shortTitle: 'Below high',
      summary: `Sales were ${money(last.revenue!)} in ${last.year.label}, and had not passed their earlier high.`,
    }
    case 'steady': return {
      title: driftTitle(overall(run)), shortTitle: 'Steady',
      summary: `Sales changed by less than ${RULES.growth * 100}% ${steadySpan(run)}.`,
    }
    case 'setback': {
      const ratio = overall(run)
      const fell = ratio !== null && Math.round(ratio * 100) < 100
      const loss = losses === 0 ? '' : run.length === 1 || losses === 1 ? 'a loss was reported' : `losses were reported in ${count(losses)} years`
      const title = fell ? `Sales ${changeWords(ratio)}${loss ? ` and ${loss}` : ''}` : loss ? `${loss[0]!.toUpperCase()}${loss.slice(1)}` : 'Sales fell'
      const digits = digitsFor(base(run)!.previousRevenue, last.revenue)
      const amounts = lossYears(run).map((y) => `${money(y.profit!)} in ${y.year.label}`)
      return {
        title, shortTitle: losses === run.length ? 'Loss' : fell ? 'Sales down' : losses ? 'Loss' : 'Sales down',
        summary: amounts.length > 0 && amounts.length <= 3
          ? `The reported ${amounts.length === 1 ? 'loss was' : 'losses were'} ${amounts.join(', ')}. The filings don’t say why.`
          : `Sales went from ${money(base(run)!.previousRevenue, digits)} in ${base(run)!.against.label} to ${money(last.revenue!, digits)} in ${last.year.label}. The filings don’t say why.`,
      }
    }
  }
}

/**
 * How the years in "between X and Y" turned out. A chapter is compared with the year before
 * it, so that year is named in the sentence and has to be counted here as well.
 */
function resultsOver(run: StoryYear[]): string {
  const from = base(run)
  const named = [...(from ? [{ label: from.against.label, result: outcome(from.previousProfit) }] : []), ...run.map((y) => ({ label: y.year.label, result: outcome(y.profit) }))]
  const known = named.filter((y) => y.result !== 'unknown')
  const silent = named.filter((y) => y.result === 'unknown').map((y) => y.label)
  if (known.length === 0) return '. The accounts give no profit figures.'

  const gaps = run.some((y) => y.comparison && !y.comparison.consecutive)
  const span = silent.length ? 'in every year that gives a profit figure' : gaps ? 'in every year we could compare' : 'every year'
  const note = silent.length === 0 ? '' : silent.length === 1 ? ` The ${silent[0]} accounts give none.` : ` The accounts for ${list(silent)} give none.`

  const groups: { result: Outcome; labels: string[] }[] = []
  for (const y of known) {
    const group = groups.at(-1)
    if (group?.result === y.result) group.labels.push(y.label)
    else groups.push({ result: y.result, labels: [y.label] })
  }
  const word = (o: Outcome) => (o === 'break-even' ? 'breaking even' : `a ${o}`)
  const [first, second] = groups
  if (!second) return `, ${first!.result === 'break-even' ? `breaking even ${span}` : `with ${word(first!.result)} reported ${span}`}.${note}`
  if (groups.length === 2) {
    const early = first!.labels.length <= 3 ? `in ${list(first!.labels)}` : `up to ${first!.labels.at(-1)}`
    const later = second.labels.length === 1 ? `in ${second.labels[0]}` : `in each later year${silent.length ? ' that gives a profit figure' : gaps ? ' we could compare' : ''}`
    return `, going from ${word(first!.result)} ${early} to ${word(second.result)} ${later}.${note}`
  }
  const tally = (['profit', 'loss', 'break-even'] as const).map((o) => ({ o, n: known.filter((y) => y.result === o).length })).filter((t) => t.n > 0)
  const parts = tally.map((t, i) => `${t.o === 'break-even' ? 'break-even results' : `a ${t.o}`} in ${count(t.n)}${i === 0 ? (t.n === 1 ? ' year' : ' years') : ''}`)
  return `, with ${list(parts)}.${note}`
}

/** "each year" is only true when no year in between was left out. */
function steadySpan(run: StoryYear[]): string {
  if (run.length > 1) return run.every((y) => y.comparison?.consecutive) ? 'each year' : 'from one comparable year to the next'
  const { against, consecutive } = base(run)!
  return consecutive ? 'in the year' : `between ${against.label} and ${run[0]!.year.label}`
}

/** Small yearly changes can still add up, so a long steady run is judged as a whole. */
export function driftTitle(ratio: number | null): string {
  if (ratio !== null && ratio >= 1 + RULES.growth) return 'Sales rose gradually'
  if (ratio !== null && ratio <= 1 - RULES.fall) return 'Sales slipped gradually'
  return 'Sales held fairly steady'
}

/** Says which years sit inside a comparison without being part of it. */
function leftOutBetween(run: StoryYear[], years: StoryYear[]): string {
  const from = base(run)?.against.start
  if (from === undefined) return ''
  const skipped = years.filter((y) => y.year.start > from && y.year.start < run[0]!.year.start)
  if (skipped.length === 0) return ''
  const so = run.length === 1 ? ', so this isn’t a one-year change' : ''
  if (skipped.length > 1) return ` We left out the ${count(skipped.length)} years in between${so}.`
  const y = skipped[0]!
  return y.status === 'missing' ? ` There are no accounts for ${y.year.label} in between${so}.`
    : y.versions.length > 0 ? ` The filings for ${y.year.label} in between disagree${so}.` : ` The ${y.year.label} figures in between are flagged${so}.`
}

/** A few words for one year, shown beside its figures. Only ever about that year. */
export function captionFor(y: YearFigures, highest: HighestSales, latest: YearFigures | null): string | null {
  if (y.status !== 'comparable') return null
  const loss = outcome(y.profit) === 'loss'
  if (y.label === 'start') return 'First accounts'
  if (y === latest && y === highest.best && !loss) return highestWords(highest)
  const ratio = y.comparison!.ratio
  const sales = ratio === null ? 'Sales reported' : ratio >= 1 + RULES.growth ? 'Sales up' : ratio <= 1 - RULES.fall || (loss && ratio < 1) ? 'Sales down' : 'Little change in sales'
  return loss ? `${sales}, loss reported` : sales
}

