import type { FinancialYear } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')
const MIN_YEAR = 1850
const MAX_YEAR = 2100

function build(y: number, m: number, d: number): string | null {
  if (y < MIN_YEAR || y > MAX_YEAR) return null
  const t = new Date(Date.UTC(y, m - 1, d))
  const real = t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
  return real ? `${y}-${pad(m)}-${pad(d)}` : null
}

export interface ParsedDate { iso: string | null; dayFirst: boolean }

/** Reads ISO dates and the day-first form used in India. Impossible dates return null. */
export function parseDate(value: unknown): ParsedDate {
  if (typeof value !== 'string') return { iso: null, dayFirst: false }
  const s = value.trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/.exec(s)
  if (iso) return { iso: build(+iso[1]!, +iso[2]!, +iso[3]!), dayFirst: false }
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s)
  if (dmy) return { iso: build(+dmy[3]!, +dmy[2]!, +dmy[1]!), dayFirst: true }
  return { iso: null, dayFirst: false }
}

export const financialYear = (start: number): FinancialYear => ({
  start, label: `${start}-${pad((start + 1) % 100)}`,
})

/** Accepts 2016-17, 2016-2017 and FY 2016-17. The two halves must be consecutive. */
export function parseFinancialYear(value: unknown): FinancialYear | null {
  if (typeof value !== 'string') return null
  const m = /^(?:FY\s*)?(\d{4})\s*[-/–]\s*(\d{2}|\d{4})$/i.exec(value.trim())
  if (!m) return null
  const start = +m[1]!
  const end = m[2]!.length === 4 ? +m[2]! : start - (start % 100) + +m[2]! + (+m[2]! < start % 100 ? 100 : 0)
  return end === start + 1 && start >= MIN_YEAR && start < MAX_YEAR ? financialYear(start) : null
}

/** The financial year (April to March) that a date falls in. */
export function yearOfDate(iso: string): FinancialYear {
  const [y, m] = iso.split('-').map(Number)
  return financialYear(m! >= 4 ? y! : y! - 1)
}

export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

export const yearEnd = (y: FinancialYear): string => `${y.start + 1}-03-31`
