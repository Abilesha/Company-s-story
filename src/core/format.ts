const LAKH = 1e5
const CRORE = 1e7

const trim = (n: number, digits: number) =>
  n.toLocaleString('en-IN', { maximumFractionDigits: digits })

/** Rupees to the words Indian readers use: ₹18.4 lakh, ₹11.25 crore. Always unsigned. */
export function money(rupees: number, digits = 2): string {
  const n = Math.abs(rupees)
  // Thresholds sit just under the unit so 99,99,999 does not print as "100 lakh".
  if (n >= CRORE * 0.99995) return `₹${trim(n / CRORE, digits)} crore`
  if (n >= LAKH * 0.99995) return `₹${trim(n / LAKH, digits)} lakh`
  return `₹${trim(n, 0)}`
}

/**
 * Decimals needed so that amounts shown side by side look different when they are different.
 * Stops "rose from ₹1.02 crore to ₹1.02 crore". Two is almost always enough.
 */
export function digitsFor(...amounts: (number | null)[]): number {
  const values = [...new Set(amounts.filter((a) => a !== null).map(Math.abs))]
  for (let digits = 2; digits < 7; digits++) if (new Set(values.map((v) => money(v, digits))).size === values.length) return digits
  return 7
}

/** For tight spaces such as chart labels. */
export const moneyShort = (rupees: number, digits = 2): string =>
  (rupees < 0 ? '\u2212' : '') + money(rupees, digits).replace(' crore', ' cr').replace(' lakh', ' L')

export const profitWords = (rupees: number, digits = 2): string =>
  rupees < 0 ? `a loss of ${money(rupees, digits)}` : rupees === 0 ? 'neither a profit nor a loss' : `a profit of ${money(rupees, digits)}`

export const count = (n: number): string => n.toLocaleString('en-IN')

export const plural = (n: number, one: string, many = `${one}s`): string => `${count(n)} ${n === 1 ? one : many}`

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** ISO date to "11 July 2016" without going through a time zone. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m! - 1]} ${y}`
}

export const monthYear = (iso: string): string => longDate(iso).replace(/^\d+ /, '')

export function list(items: string[]): string {
  if (items.length < 2) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}
