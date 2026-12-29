const UNITS: Record<string, number> = {
  rupee: 1, rupees: 1, inr: 1, rs: 1, '₹': 1,
  thousand: 1e3, thousands: 1e3,
  lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5,
  million: 1e6, millions: 1e6,
  crore: 1e7, crores: 1e7, cr: 1e7,
}

export const unitFactor = (unit: unknown): number | null =>
  typeof unit === 'string' ? UNITS[unit.trim().toLowerCase().replace(/\.$/, '')] ?? null : null

/** Accepts numbers and number-like text such as "1,23,456" or "(3.1)". Anything else is null. */
export function parseNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const s = value.trim().replace(/^₹\s*/, '').replace(/,/g, '')
  const bracketed = /^\((\d+(?:\.\d+)?)\)$/.exec(s)
  if (bracketed) return -Number(bracketed[1])
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null
}

/** Converts using the stated unit only, rounded to whole rupees to drop floating-point dust. */
export function toRupees(value: unknown, unit: unknown): number | null {
  const n = parseNumber(value)
  const f = unitFactor(unit)
  if (n === null || f === null) return null
  const r = Math.round(n * f)
  return Number.isSafeInteger(r) ? r : null
}
