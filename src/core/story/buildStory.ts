import type { CompanyStory, Filing, FilingsFile, Issue, LedgerEntry, StoryYear } from '../types'
import { RULES } from '../finance/rules'
import { calculate, type YearInput } from '../finance/calculate'
import { yearOfDate } from '../normalise/dates'
import { normalise } from '../normalise/normalise'
import { missingAccountsIssue, validate, type Verdict } from '../validate/validate'
import { highestSales } from '../finance/highest'
import { buildSegments, captionFor } from './chapters'
import { companyDetails } from './details'
import { overview } from './overview'
import { eventFor, yearSentence } from './sentences'

/** The year a filing belongs to: the one it states, otherwise the one it was filed in. */
const homeYear = (f: Filing) => f.statedYear ?? (f.kind !== 'accounts' && f.filed ? yearOfDate(f.filed) : null)

/** Step 5. The one function the UI calls. Same file and same date in, same story out. */
export function buildStory(file: FilingsFile, today: string): CompanyStory {
  const filings = normalise(file.records)
  const checked = validate(filings, today)
  const used = filings.filter((f) => checked.verdicts.get(f.key)!.disposition === 'used')

  const starts = used.map((f) => homeYear(f)?.start).filter((s) => s !== undefined)
  // A loop, not Math.min(...starts): spreading thousands of values can overflow the stack.
  const first = starts.reduce((a, b) => Math.min(a, b), Infinity)
  const last = starts.reduce((a, b) => Math.max(a, b), -Infinity)
  const inputs = new Map<number, YearInput>()
  for (const [start, filing] of checked.accounts) inputs.set(start, { filing, versions: [], comparable: !checked.flaggedYears.has(start) })
  for (const [start, versions] of checked.conflicts) inputs.set(start, { filing: null, versions, comparable: false })
  const figures = calculate(first, last, inputs)

  const gapIssue = missingAccountsIssue(figures.filter((y) => y.status === 'missing').map((y) => y.year.label))
  const issues: Issue[] = gapIssue ? insertAfterChecks(checked.issues, gapIssue) : checked.issues

  const byYear = new Map<number, Filing[]>()
  for (const f of used) {
    const start = homeYear(f)?.start
    if (start === undefined) continue
    const own = byYear.get(start)
    if (own) own.push(f)
    else byYear.set(start, [f])
  }
  const highestFigures = highestSales(figures)
  const latestFigures = figures.findLast((y) => y.status === 'comparable') ?? null
  let holders: { n: number; year: string } | null = null
  const years: StoryYear[] = figures.map((y) => {
    const own = (byYear.get(y.year.start) ?? []).sort((a, b) => (a.filed ?? '').localeCompare(b.filed ?? '') || a.index - b.index)
    const events = own.flatMap((f) => {
      const event = eventFor(f, issues, holders)
      if (f.kind === 'annual-return' && f.shareholders !== null) holders = { n: f.shareholders, year: y.year.label }
      return event ? [event] : []
    })
    return { ...y, sentence: yearSentence(y), caption: captionFor(y, highestFigures, latestFigures), events, filings: own, issues: issues.filter((i) => i.years.includes(y.year.label)) }
  })

  const tellsStory = years.filter((y) => y.status === 'comparable').length >= RULES.yearsForTrend
  const highest = highestSales(years)
  const ledger = buildLedger(file, filings, checked.verdicts, issues)
  const tally = (d: LedgerEntry['disposition']) => ledger.filter((l) => l.disposition === d).length

  return {
    company: file.company, fileNote: file.note,
    mode: years.length === 0 ? 'empty' : tellsStory ? 'story' : 'timeline',
    details: companyDetails(file.company, used),
    ...overview(years, used, tellsStory, highest),
    years, segments: buildSegments(years, tellsStory, highest),
    unplaced: used.filter((f) => !homeYear(f)),
    attention: issues.filter((i) => i.severity === 'check'),
    issues, ledger,
    counts: {
      total: file.total, repeats: tally('repeat'), replaced: tally('replaced'), unreadable: tally('unreadable'),
      used: tally('used'), flagged: ledger.filter((l) => l.disposition === 'used' && l.flagged).length,
    },
  }
}

function insertAfterChecks(issues: Issue[], extra: Issue): Issue[] {
  return [...issues.filter((i) => i.severity === 'check'), extra, ...issues.filter((i) => i.severity === 'note')]
}

function buildLedger(file: FilingsFile, filings: Filing[], verdicts: Map<string, Verdict>, issues: Issue[]): LedgerEntry[] {
  const flagged = new Set(issues.filter((i) => i.severity === 'check').flatMap((i) => i.filingKeys))
  const readable = filings.map((f): LedgerEntry => ({
    index: f.index, key: f.key, id: f.id, form: f.form, filed: f.filed,
    ...verdicts.get(f.key)!, flagged: flagged.has(f.key),
    year: homeYear(f)?.label ?? null, original: f.original,
  }))
  const unreadable = file.unreadable.map((u): LedgerEntry => ({
    index: u.index, key: `unreadable#${u.index}`, id: `Record ${u.index + 1}`, form: 'Unreadable', filed: null,
    disposition: 'unreadable', flagged: false, reason: u.reason, year: null, original: u.original,
  }))
  return [...readable, ...unreadable].sort((a, b) => a.index - b.index)
}
