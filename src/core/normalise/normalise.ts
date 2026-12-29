import type { AccountFigures, Filing, FormKind, RawRecord } from '../types'
import { parseDate, parseFinancialYear } from './dates'
import { saysRevised } from './revision'
import { parseNumber, toRupees, unitFactor } from './money'

const FORMS: Record<string, FormKind> = {
  incorporation: 'incorporation',
  accounts: 'accounts',
  'annual return': 'annual-return',
  'share allotment': 'share-allotment',
  'loan registered': 'loan-registered',
  'loan repaid': 'loan-repaid',
  'director left': 'director-left',
  'director joined': 'director-joined',
}

const text = (v: unknown): string | null => {
  if (typeof v === 'string') return v.trim() || null
  return typeof v === 'number' ? String(v) : null
}

const asWritten = (v: unknown): string => (v === null || v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v))

function figures(r: Record<string, unknown>): AccountFigures {
  const unit = text(r.unit)
  const filed = (v: unknown) => (v === null || v === undefined || v === '' ? 'not given' : [asWritten(v), unit ?? '(no unit given)'].join(' '))
  return {
    revenue: toRupees(r.revenue, unit),
    profit: toRupees(r.profit, unit),
    unit,
    unitKnown: unitFactor(unit) !== null,
    revenueAsFiled: filed(r.revenue),
    profitAsFiled: filed(r.profit),
  }
}

/** Step 2. Puts every record in one shape. The original is kept untouched beside it. */
export function normalise(records: RawRecord[]): Filing[] {
  return records.map(({ index, value: r }) => {
    const id = text(r.id) ?? `Record ${index + 1}`
    const form = text(r.form) ?? 'Unnamed form'
    const kind = FORMS[form.toLowerCase()] ?? 'other'
    return {
      key: `${id}#${index}`,
      index, id, kind, form,
      filed: parseDate(r.filed).iso,
      filedAsWritten: asWritten(r.filed),
      statedYear: parseFinancialYear(r.financial_year),
      yearAsWritten: asWritten(r.financial_year),
      accounts: kind === 'accounts' ? figures(r) : null,
      directors: Array.isArray(r.directors) ? r.directors.map(text).filter((d) => d !== null) : [],
      person: text(r.name),
      lender: text(r.lender),
      amount: [r.capital_inr, r.raised_inr, r.amount_inr].map(parseNumber).find((n) => n !== null) ?? null,
      shares: parseNumber(r.shares),
      shareholders: parseNumber(r.shareholders),
      markedRevised: saysRevised(text(r.note)),
      original: r,
    }
  })
}
