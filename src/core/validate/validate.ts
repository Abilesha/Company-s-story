import type { Disposition, Filing, Issue, RawRecord } from '../types'
import { count, digitsFor, list, longDate, money, plural, profitWords } from '../format'
import { RULES } from '../finance/rules'
import { daysBetween, parseDate, yearEnd, yearOfDate } from '../normalise/dates'
import { unitFactor } from '../normalise/money'

export interface Verdict { disposition: Disposition; reason: string }

export interface Validation {
  issues: Issue[]
  verdicts: Map<string, Verdict>
  /** The one set of accounts used for each year, keyed by the year it starts. */
  accounts: Map<number, Filing>
  /** Years whose accounts disagree with nothing to settle it. None of them is in `accounts`. */
  conflicts: Map<number, Filing[]>
  flaggedYears: Set<number>
}

/**
 * Step 3. Finds problems and describes them. It never changes a figure:
 * the only thing that can replace a filing is a later filing for the same year.
 */
export function validate(filings: Filing[], today: string): Validation {
  const issues: Issue[] = []
  const verdicts = new Map<string, Verdict>()
  const add = (i: Omit<Issue, 'years'> & { years?: string[] }) => issues.push({ years: [], ...i })

  const live = removeRepeats(filings, verdicts, add)
  const { accounts, conflicts } = chooseAccounts(live, verdicts, add)
  const inUse = live.filter((f) => !verdicts.has(f.key))
  const flaggedYears = checkFigures(accounts, add)

  checkScale(accounts, flaggedYears, add)
  checkLoans(inUse, add)
  checkDates(inUse, today, add)
  checkTiming(inUse, accounts, conflicts, add)
  checkRecordShape(filings, inUse, add)

  for (const f of inUse) verdicts.set(f.key, { disposition: 'used', reason: 'Used in the story.' })
  issues.sort((a, b) => Number(a.severity === 'note') - Number(b.severity === 'note'))
  return { issues, verdicts, accounts, conflicts, flaggedYears }
}

type Add = (i: Omit<Issue, 'years'> & { years?: string[] }) => void

/** Everything about a record except how its date happens to be written. */
const fingerprint = (r: RawRecord['value']): string =>
  JSON.stringify(Object.entries({ ...r, filed: parseDate(r.filed).iso ?? r.filed }).sort(([a], [b]) => a.localeCompare(b)))

function removeRepeats(filings: Filing[], verdicts: Map<string, Verdict>, add: Add): Filing[] {
  const byId = new Map<string, Filing[]>()
  for (const f of filings) byId.set(f.id, [...(byId.get(f.id) ?? []), f])
  const live: Filing[] = []

  for (const [id, group] of byId) {
    const kept: Filing[] = []
    for (const f of group) {
      const twin = kept.find((k) => fingerprint(k.original) === fingerprint(f.original))
      if (!twin) { kept.push(f); continue }
      verdicts.set(f.key, { disposition: 'repeat', reason: `Repeats ${id}. Counted once.` })
      const dates = f.filedAsWritten !== twin.filedAsWritten
      add({
        code: 'repeat', severity: 'note',
        title: `${f.form} ${id} appears twice`,
        detail: dates
          ? `Both copies hold the same information. Only the date is written differently: “${twin.filedAsWritten}” and “${f.filedAsWritten}”.`
          : 'Both copies are identical.',
        handling: 'We counted it once. The second copy stays in the list of records below.',
        filingKeys: [twin.key, f.key],
        years: f.statedYear ? [f.statedYear.label] : [],
      })
    }
    if (kept.length > 1) add({
      code: 'id-conflict', severity: 'check',
      title: `Number ${id} is used for different filings`,
      detail: `${kept.length} records share this number but their contents differ, so at least one number is wrong.`,
      handling: 'We kept every version, because nothing in the file says which one is right.',
      filingKeys: kept.map((k) => k.key),
    })
    live.push(...kept)
  }
  return live.sort((a, b) => a.index - b.index)
}

function chooseAccounts(live: Filing[], verdicts: Map<string, Verdict>, add: Add): Pick<Validation, 'accounts' | 'conflicts'> {
  const groups = new Map<number, Filing[]>()
  for (const f of live) {
    if (f.kind !== 'accounts') continue
    if (!f.statedYear) {
      add({
        code: 'accounts-without-year', severity: 'check',
        title: `Accounts ${f.id} don’t say which year they cover`,
        detail: f.yearAsWritten ? `The year is written as “${f.yearAsWritten}”, which isn’t a financial year we can read.` : 'The financial year is blank.',
        handling: 'We left these figures out of the chart instead of guessing the year.',
        filingKeys: [f.key],
      })
      continue
    }
    groups.set(f.statedYear.start, [...(groups.get(f.statedYear.start) ?? []), f])
  }

  const accounts = new Map<number, Filing>()
  const conflicts = new Map<number, Filing[]>()
  for (const [start, group] of groups) {
    const order = [...group].sort((a, b) => (a.filed ?? '').localeCompare(b.filed ?? '') || a.index - b.index)
    if (order.length === 1) { accounts.set(start, order[0]!); continue }
    const year = order[0]!.statedYear!.label
    const base = { filingKeys: order.map((o) => o.key), years: [year] }
    const final = finalRevision(order)

    if (final) {
      accounts.set(start, final)
      const older = order.filter((o) => o !== final)
      const before = older.at(-1)!
      for (const old of older) verdicts.set(old.key, { disposition: 'replaced', reason: `Replaced by ${final.id}.` })
      const change = (a: number | null, b: number | null) => (a === null || b === null ? 'not comparable' : `${signed(a, digitsFor(a, b))} to ${signed(b, digitsFor(a, b))}`)
      add({ ...base, code: 'revised', severity: 'note', title: `The ${year} accounts were revised`,
        detail: `${before.id} was followed by ${final.id}. Sales went from ${change(before.accounts!.revenue, final.accounts!.revenue)} and profit from ${change(before.accounts!.profit, final.accounts!.profit)}.`,
        handling: `We used ${final.id}, which is marked as revised. The earlier version stays in the list of records below.` })
    } else if (order.every((o) => sameFigures(o, order[0]!))) {
      accounts.set(start, order.at(-1)!)
      add({ ...base, code: 'same-accounts', severity: 'note', title: `The ${year} accounts were filed ${order.length === 2 ? 'twice' : `${order.length} times`}`,
        detail: `${list(order.map((o) => o.id))} report the same sales and profit.`, handling: 'We show the figures once and list every filing in that year.' })
    } else {
      conflicts.set(start, order)
      add({ ...base, code: 'accounts-conflict', severity: 'check', title: `The accounts for ${year} disagree`,
        detail: `${order.map((o) => `${versionInWords(o, order)}.`).join(' ')} Nothing in the file settles which is right.`,
        handling: 'We show every version, choose none of them, and leave this year out of comparisons. Check the signed accounts.' })
    }
  }
  return { accounts, conflicts }
}

/** A revision settles the year only if it is clearly the last word: marked as revised, and filed after the rest. */
function finalRevision(order: Filing[]): Filing | null {
  const revised = order.filter((o) => o.markedRevised)
  const final = revised.at(-1)
  if (!final) return null
  // Without a date on both sides, the mark alone is enough only when it is the only one.
  const settles = order.every((o) => o === final || (o.filed && final.filed ? o.filed < final.filed || (o.filed === final.filed && !o.markedRevised) : !o.markedRevised))
  return settles ? final : null
}

const sameFigures = (a: Filing, b: Filing): boolean =>
  a.accounts!.revenue !== null && a.accounts!.profit !== null && a.accounts!.revenue === b.accounts!.revenue && a.accounts!.profit === b.accounts!.profit

/** One set of accounts in words: "S1 reports sales of ₹1 crore and a profit of ₹8 lakh". */
function versionInWords(f: Filing, all: Filing[]): string {
  const digits = (pick: 'revenue' | 'profit') => digitsFor(...all.map((o) => o.accounts![pick]))
  const a = f.accounts!
  const note = typeof f.original.note === 'string' && f.original.note.trim() ? `, with the note “${f.original.note.trim()}”,` : ''
  return `${f.id}${note} reports sales of ${a.revenue === null ? `“${a.revenueAsFiled}”` : signed(a.revenue, digits('revenue'))} and ${a.profit === null ? `profit of “${a.profitAsFiled}”` : profitWords(a.profit, digits('profit'))}`
}

const signed = (n: number, digits = 2) => (n < 0 ? '\u2212' : '') + money(n, digits)

function checkFigures(accounts: Map<number, Filing>, add: Add): Set<number> {
  const unreliable = new Set<number>()
  for (const [start, f] of accounts) {
    const a = f.accounts!
    const year = f.statedYear!.label
    const base = { severity: 'check' as const, filingKeys: [f.key], years: [year] }
    if (!a.unitKnown) {
      unreliable.add(start)
      add({ ...base, code: 'unknown-unit', title: `The ${year} accounts don’t give a unit we can read`,
        detail: a.unit ? `The unit is written as “${a.unit}”.` : 'The figures could be rupees, lakhs or crores.',
        handling: 'We show the figures as filed but leave them out of the chart and the trend.' })
    } else if (a.revenue === null) {
      unreliable.add(start)
      add({ ...base, code: 'missing-figure', title: `The ${year} accounts have no usable sales figure`,
        detail: `Sales are recorded as “${a.revenueAsFiled}”.`, handling: 'We say so in the story and draw no trend from this year.' })
    } else if (a.revenue < 0) {
      unreliable.add(start)
      add({ ...base, code: 'negative-sales', title: `Sales for ${year} are below zero`,
        detail: `The accounts report ${a.revenueAsFiled}. Sales are not normally negative.`, handling: 'We show the figure as filed and draw no trend from it.' })
    } else if (a.profit === null) {
      add({ ...base, code: 'missing-figure', title: `The ${year} accounts have no usable profit figure`,
        detail: `Profit is recorded as “${a.profitAsFiled}”.`, handling: 'We describe sales only for this year.' })
    } else if (a.profit > a.revenue) {
      add({ ...base, code: 'profit-above-sales', title: `Profit is higher than sales in ${year}`,
        detail: `The accounts report sales of ${money(a.revenue)} and profit of ${money(a.profit)}. Other income can cause this, but it is unusual.`,
        handling: 'We show both figures as filed.' })
    }
  }
  return unreliable
}

const SCALE_UNITS = ['rupees', 'lakhs', 'crores']
type Row = [start: number, filing: Filing]
const sales = (f: Filing) => f.accounts!.revenue!

/**
 * Finds a year whose sales are far out of line with the rest. A flag never says the figure
 * is wrong, only that it isn't suitable for comparison until someone checks it.
 */
function checkScale(accounts: Map<number, Filing>, flagged: Set<number>, add: Add) {
  const rows: Row[] = [...accounts.entries()].filter(([s, f]) => !flagged.has(s) && sales(f) > 0).sort(([a], [b]) => a - b)
  const found = new Set<number>()

  // Years with two neighbours go first: they are the stronger evidence. Otherwise a sound
  // first or last year could be blamed for sitting beside the one that is really off.
  for (let i = 1; i < rows.length - 1; i++) {
    const [start, f] = rows[i]!
    const ratios = [rows[i - 1]!, rows[i + 1]!].map(([, n]) => sales(f) / sales(n))
    const average = Math.sqrt(ratios[0]! * ratios[1]!)
    const high = average >= RULES.spikeAverage && ratios.every((r) => r >= RULES.spikeEachSide)
    const low = average <= 1 / RULES.spikeAverage && ratios.every((r) => r <= 1 / RULES.spikeEachSide)
    if (high || low) found.add(start)
  }
  for (const last of [true, false]) {
    const calm = rows.filter(([s]) => !found.has(s))
    if (last) calm.reverse()
    const [edge, ...others] = calm
    if (!edge || others.length === 0) continue
    const ratio = sales(edge[1]) / sales(others[0]![1])
    const jump = Math.max(ratio, 1 / ratio)
    const moves = others.slice(1).map(([, f], i) => sales(f) / sales(others[i]![1]))
    const steady = others.length >= RULES.edgeHistory && moves.every((m) => Math.max(m, 1 / m) <= RULES.edgeCalm)
    // A small first year is how most companies begin, so history alone never flags it.
    const unusual = jump >= RULES.edgeJump && steady && (last || ratio > 1)
    if (unusual || (jump >= RULES.scaleOneSide && fittingUnit(edge[1], [others[0]![1]]))) found.add(edge[0])
  }

  rows.forEach(([start, f], i) => {
    if (!found.has(start)) return
    flagged.add(start)
    const year = f.statedYear!.label
    const near = (step: number) => { for (let j = i + step; rows[j]; j += step) if (!found.has(rows[j]![0])) return rows[j]![1]; return undefined }
    const [before, after] = [near(-1), near(1)]
    const unit = fittingUnit(f, [before, after].filter((n) => n !== undefined))
    const parts = [`The accounts report sales of ${f.accounts!.revenueAsFiled}.`]
    if (before) parts.push(`That is ${versus(sales(f) / sales(before))} the ${before.statedYear!.label} figure of ${money(sales(before))}.`)
    if (after) parts.push(`The ${after.statedYear!.label} accounts report ${money(sales(after))}, ${versus(sales(after) / sales(f))} this figure.`)
    parts.push(`Sales may really have moved this sharply, or ${unit ? `the unit may be wrong: “${unit}” in place of “${f.accounts!.unit}” would fit the years around it` : 'a figure may have been entered wrongly'}. Nothing in the file settles it.`)
    add({ code: 'scale', severity: 'check', title: `Sales for ${year} look out of line`, detail: parts.join(' '),
      handling: `We show ${money(sales(f))} exactly as filed, flag it, and leave this year out of comparisons. Check the signed accounts.`,
      filingKeys: [f.key], years: [year] })
  })

  // Large changes we do NOT doubt are still worth a mention, clearly separate from the flags above.
  const kept = rows.filter(([s]) => !found.has(s))
  kept.slice(1).forEach(([, f], i) => {
    const before = kept[i]![1]
    const ratio = sales(f) / sales(before)
    if (Math.max(ratio, 1 / ratio) < RULES.edgeJump) return
    add({ code: 'large-change', severity: 'note', title: `Reported sales changed sharply by ${f.statedYear!.label}`,
      detail: `They went from ${money(sales(before))} in ${before.statedYear!.label} to ${money(sales(f))} in ${f.statedYear!.label}. Nothing else in this file suggests a mistake.`,
      handling: 'We include it in comparisons. A change this large is still worth asking about.', filingKeys: [f.key], years: [f.statedYear!.label] })
  })
}

/** Another unit that would bring the figure into line with every neighbour, if there is one. */
function fittingUnit(f: Filing, near: Filing[]): string | null {
  const own = unitFactor(f.accounts!.unit)!
  return SCALE_UNITS.find((u) => {
    const factor = unitFactor(u)! / own
    return factor !== 1 && near.every((n) => { const r = (sales(f) * factor) / sales(n); return r <= RULES.unitFit && r >= 1 / RULES.unitFit })
  }) ?? null
}

const versus = (ratio: number) => (ratio < 1 ? `about ${Math.min(99, Math.round((1 - ratio) * 100))}% below` : `about ${count(ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10)} times`)

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** "almost seven months", "12 days". */
function spanWords(days: number): string {
  const months = days / 30.44
  const n = Math.round(months)
  if (n < 1) return plural(days, 'day')
  return `${months < n - 0.1 ? 'almost' : months > n + 0.1 ? 'just over' : 'about'} ${NUMBERS[n - 1] ?? n} ${n === 1 ? 'month' : 'months'}`
}

/**
 * The format has no loan ID, so a loan and a repayment can only be paired by bank and
 * amount. That is a resemblance, not proof, and every sentence here has to say so.
 */
function checkLoans(inUse: Filing[], add: Add) {
  const loans = inUse.filter((f) => f.kind === 'loan-registered')
  const alike = (a: Filing, b: Filing) => a.amount !== null && a.amount === b.amount && a.lender?.toLowerCase() === b.lender?.toLowerCase()
  const line = (f: Filing) => [`${f.id}, ${f.form}: ${f.filed ? `filed ${longDate(f.filed)}` : 'no usable filing date'}`, f.amount !== null && money(f.amount), f.lender].filter(Boolean).join(', ')

  for (const repaid of inUse.filter((f) => f.kind === 'loan-repaid')) {
    const candidates = loans.filter((l) => alike(l, repaid))
    const loan = candidates.find((l) => l.filed && repaid.filed && l.filed <= repaid.filed) ?? candidates[0]
    if (!loan) {
      add({ code: 'loan-unmatched', severity: 'note', title: 'A repaid loan has no matching registration here',
        detail: `${line(repaid)}. We found no loan filing in this file with the same bank and amount.`, handling: 'We show the repayment as filed.', filingKeys: [repaid.key] })
      continue
    }
    loans.splice(loans.indexOf(loan), 1)
    const same = loan.lender ? 'The bank and amount match' : 'The amounts match'
    const base = { filingKeys: [loan.key, repaid.key], years: [...new Set([repaid, loan].flatMap((f) => (f.filed ? [yearOfDate(f.filed).label] : [])))], items: [line(repaid), line(loan)] }
    if (loan.filed && repaid.filed && repaid.filed < loan.filed) add({ ...base, code: 'loan-dates', severity: 'check', title: 'Loan dates need checking',
      detail: `${same}, but neither filing has a loan ID, so these may be one loan or two. If they are the same loan, the repayment was filed ${spanWords(daysBetween(repaid.filed, loan.filed))} before the registration, which is unusual.`,
      handling: 'We show both as filed, and don’t say whether any loan is still owed.' })
    else add({ ...base, code: 'loan-pair', severity: 'note', title: 'A loan and a repayment look related',
      detail: `${same}, but neither filing has a loan ID, so we can’t be sure they are the same loan.`, handling: 'We show both as filed, and don’t say whether any loan is still owed.' })
  }
  for (const loan of loans) add({ code: 'loan-open', severity: 'note', title: 'We found no matching repayment for a loan',
    detail: `${line(loan)}. No repayment in this file has the same bank and amount.`,
    handling: 'We say only what was filed. The loan may still be owed, or the repayment may not be in this file.',
    filingKeys: [loan.key], years: loan.filed ? [yearOfDate(loan.filed).label] : [] })
}

/** Years between the first and last filing for which this file holds no accounts. */
export function missingAccountsIssue(years: string[]): Issue | null {
  if (years.length === 0) return null
  const one = years.length === 1
  const named = years.length <= 6 ? list(years) : `${years.length} years between ${years[0]} and ${years.at(-1)}`
  return {
    code: 'missing-accounts', severity: 'check',
    title: `No accounts in this file for ${one ? years[0] : named}`,
    detail: `This file has no sales or profit figures for ${one ? 'that year' : 'those years'}. That tells us about the paperwork we have, not about how the business did.`,
    handling: `We leave a visible gap, leave ${one ? 'it' : 'them'} out of every comparison, and never join the years either side.`,
    filingKeys: [], years,
  }
}

function checkDates(inUse: Filing[], today: string, add: Add) {
  for (const f of inUse) {
    const base = { severity: 'check' as const, filingKeys: [f.key], years: f.statedYear ? [f.statedYear.label] : [] }
    if (!f.filed) add({ ...base, code: 'bad-date', title: `${f.form} ${f.id} has no usable filing date`,
      detail: f.filedAsWritten ? `The date is written as “${f.filedAsWritten}”, which isn’t a real date we can read.` : 'The date is blank.',
      handling: f.statedYear ? 'It states its financial year, so we could still place it.' : 'We can’t place it in a year, so it appears under “Filings without a year”.' })
    else if (f.filed > today) add({ ...base, code: 'future-date', title: `${f.form} ${f.id} is dated in the future`,
      detail: `It is dated ${longDate(f.filed)}.`, handling: 'We kept the date as filed.' })
    else if (f.kind === 'accounts' && f.statedYear && f.filed <= yearEnd(f.statedYear)) add({ ...base, code: 'early-accounts',
      title: `The ${f.statedYear.label} accounts were filed before that year ended`,
      detail: `${f.id} is dated ${longDate(f.filed)}, but the year ran to ${longDate(yearEnd(f.statedYear))}.`, handling: 'We kept the date and figures as filed.' })
  }
}

function checkTiming(inUse: Filing[], accounts: Map<number, Filing>, conflicts: Map<number, Filing[]>, add: Add) {
  const lag = (f: Filing) => daysBetween(yearEnd(f.statedYear!), f.filed!)
  const timed = [...accounts.values()].filter((f) => f.filed && !f.markedRevised)
  if (timed.length >= 4) {
    const lags = timed.map(lag).sort((a, b) => a - b)
    const usual = lags[Math.floor(lags.length / 2)]!
    for (const f of timed) if (lag(f) - usual > RULES.lateDays) add({
      code: 'late-accounts', severity: 'note', title: `The ${f.statedYear!.label} accounts were filed later in the year than its others`,
      detail: `They were filed on ${longDate(f.filed!)}, about ${Math.round((lag(f) - usual) / 7)} weeks later in the year than this company’s other accounts.`,
      handling: 'We mention it only. The file doesn’t give the due date, so this isn’t proof of a missed deadline.',
      filingKeys: [f.key], years: [f.statedYear!.label] })
  }

  const born = inUse.find((f) => f.kind === 'incorporation' && f.filed)
  if (born) {
    const year = yearOfDate(born.filed!)
    const first = accounts.get(year.start)
    const days = daysBetween(born.filed!, yearEnd(year))
    if (first && days < 330) add({ code: 'short-year', severity: 'note', title: 'The first accounts may cover a short year',
      detail: `The incorporation was filed on ${longDate(born.filed!)}, so the first accounts may cover only about ${Math.round(days / 30.4)} months.`,
      handling: 'We show the first-year figures as filed. The file doesn’t give the period covered, but a short first year could make the jump into the next one look bigger.',
      filingKeys: [born.key, first.key], years: [year.label] })
  }

  const returns = new Set(inUse.filter((f) => f.kind === 'annual-return' && f.statedYear).map((f) => f.statedYear!.start))
  const without = [...accounts.values(), ...[...conflicts.values()].map((v) => v[0]!)].filter((f) => !returns.has(f.statedYear!.start)).map((f) => f.statedYear!.label).sort()
  if (returns.size > 0 && without.length > 0) add({ code: 'missing-returns', severity: 'note',
    title: `${plural(without.length, 'year')} with accounts ${without.length === 1 ? 'has' : 'have'} no annual return here`,
    detail: `This file has no annual return for ${list(without)}, so we can’t see how many shareholders there were in ${without.length === 1 ? 'that year' : 'those years'}.`,
    handling: 'We show the number of shareholders only for years that state it.', filingKeys: [], years: without })
}

function checkRecordShape(all: Filing[], inUse: Filing[], add: Add) {
  const units = [...new Set([...inUse].filter((f) => f.accounts?.unitKnown).map((f) => f.accounts!.unit!.toLowerCase()))]
  if (units.length > 1) add({ code: 'mixed-units', severity: 'note', title: 'The accounts use different units',
    detail: `Figures are filed in ${list(units)}.`,
    handling: 'We converted each figure using the unit written on that filing, so they can share one chart. Each year still shows the original.', filingKeys: [] })

  const unknown = inUse.filter((f) => f.kind === 'other')
  if (unknown.length) add({ code: 'unknown-form', severity: 'note', title: `${plural(unknown.length, 'filing')} of a type we don’t interpret`,
    detail: `${list([...new Set(unknown.map((f) => f.form))].slice(0, 5))}.`, handling: 'We list them in their year without explaining what they mean.', filingKeys: unknown.map((f) => f.key) })

  const nameless = all.filter((f) => f.original.id === undefined || f.original.id === null || f.original.id === '')
  if (nameless.length) add({ code: 'no-id', severity: 'note', title: `${plural(nameless.length, 'filing')} without a number`,
    detail: 'Every filing should have its own number.', handling: 'We refer to them by their position in the file.', filingKeys: nameless.map((f) => f.key) })
}
