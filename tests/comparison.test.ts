/** What was reported is always shown. What is claimed depends only on figures suitable for comparison. */
import { describe, expect, it } from 'vitest'
import { codes, company, sampleText, tell, year } from './helpers'

const rows = (...sales: number[]) => company(sales.map((n): [number, number] => [n, n / 10]))
const flagged = (...sales: number[]) => tell(rows(...sales)).years.filter((y) => y.status === 'flagged').map((y) => y.revenue! / 1e5)

describe('one ₹100 crore figure among years of about ₹10 crore', () => {
  const s = tell(sampleText('spike'))
  const odd = year(s, '2020-21')
  it('still shows the figure as filed', () => {
    expect(odd.revenue).toBe(1_000_000_000)
    expect(odd.filing!.accounts!.revenueAsFiled).toBe('100 crores')
  })
  it('never calls it the highest, or lets it shape the other years', () => {
    expect(odd).toMatchObject({ status: 'flagged', label: null, caption: null })
    expect(year(s, '2021-22').comparison!.against.label).toBe('2019-20')
    expect(s.segments.some((g) => g.kind === 'setback')).toBe(false)
  })
  it('limits the claim to the years compared and names the higher figure right there', () => {
    const last = s.segments.at(-1)!
    expect(last.title).toBe('Sales reached the highest of the years we could compare')
    expect(s.years.at(-1)!.caption).toBe('Highest of the years we could compare')
    expect(last.summary).toContain('The filings also report ₹100 crore for 2020-21, which is flagged.')
    expect(s.headline).toContain('A higher ₹100 crore for 2020-21 is flagged')
    expect(JSON.stringify(s)).not.toContain('ighest reported')
  })
})

describe('an old statement that was later revised', () => {
  const s = tell(sampleText('revised'))
  it('uses only the filing in force, so the replaced figure cannot be the highest', () => {
    expect(year(s, '2021-22').revenue).toBe(36_200_000)
    expect(s.ledger.find((l) => l.id === 'T1020')!.disposition).toBe('replaced')
    expect(s.years.at(-1)!.caption).toBe('Highest reported sales so far')
    expect(s.summary).not.toContain('₹6.9 crore')
  })
})

describe('when the claim must be limited for other reasons', () => {
  const base = company([[100, 10], [80, -5], [120, 9], null, [150, 12]])
  const withYear = (...extra: object[]) => tell({ ...base, filings: [...base.filings, ...extra] })
  const accounts = (id: string, revenue: unknown, unit = 'lakhs') => ({ id, form: 'Accounts', filed: '2019-10-28', financial_year: '2018-19', unit, revenue, profit: 9 })
  it('names a higher disputed figure', () => {
    const s = withYear(accounts('Q1', 130), accounts('Q2', 300))
    expect(s.headline).toBe('After a reported loss in 2016-17, sales rose to ₹1.5 crore. A higher ₹3 crore for 2018-19 is disputed')
  })
  it('does not claim the highest reported when another year can’t be read', () => {
    const s = withYear(accounts('Q1', 130, 'bags'))
    expect(s.headline).toContain('the highest of the years we could compare')
  })
  it('keeps the plain claim when the disputed figures are lower', () => {
    expect(withYear(accounts('Q1', 130), accounts('Q2', 140)).headline).toContain('the highest reported so far')
  })
})

describe('which years are flagged', () => {
  it.each([
    ['in the middle, uneven neighbours', [90, 95, 1000, 110, 130], [1000]],
    ['in the latest year', [90, 95, 100, 110, 1000], [1000]],
    ['in the first year', [1000, 95, 100, 110, 120], [1000]],
    ['far too low in the middle', [1000, 1100, 90, 1050, 1200], [90]],
  ])('flags a figure ten times out %s', (_, sales, expected) => expect(flagged(...sales)).toEqual(expected))

  it.each([
    ['fast growth from the start', [10, 40, 150, 600, 2000]],
    ['a tenfold jump that lasts', [90, 100, 950, 1100, 1200]],
    ['a tenfold fall that lasts', [900, 1000, 90, 80, 80]],
    ['an 80% fall and rebound', [1000, 1100, 200, 950, 1150]],
    ['a small first year', [10, 100, 110, 120, 130]],
    ['too short a history to judge', [100, 110, 1000]],
  ])('does not flag %s', (_, sales) => expect(flagged(...sales)).toEqual([]))

  it('mentions a large genuine change as a note, not a warning', () => {
    const s = tell(rows(90, 100, 950, 1100, 1200))
    expect(s.issues.find((i) => i.code === 'large-change')).toMatchObject({ severity: 'note' })
    expect(codes(tell(sampleText('fast')))).not.toContain('scale')
  })
  it('says so in the headline when the latest accounts are the ones left out', () => {
    expect(tell(rows(90, 95, 100, 110, 1000)).headline).toContain('The latest accounts report a higher ₹10 crore, which is flagged')
    expect(tell(rows(90, 95, 100, 110, 10)).headline).toContain('The latest accounts, for 2019-20, are flagged')
  })
})

describe('the count of years', () => {
  it('adds no explanation when every year is compared', () => {
    expect(tell(sampleText('growing')).summary).not.toContain('left out')
  })
  it('explains disputed and missing years', () => {
    expect(tell(company([[100, 10], null, null, [120, 12]])).summary).toContain('The history covers 4 years, 2015-16 to 2018-19, but we left out 2: 2016-17 and 2017-18 have no accounts in this file.')
  })
  it('calls small rises that add up gradual, not steady', () => {
    expect(tell(rows(100, 108, 116, 125)).headline).toBe('Sales rose gradually')
  })
  it('will not say “past their earlier high” when an earlier flagged figure is higher', () => {
    const s = tell(company([[100, 10], [1000, 90], [105, 9], [90, -5], [130, 9]]))
    expect(s.segments.at(-1)!.title).toBe('Back to profit, with sales above the earlier years we could compare')
  })
})

describe('loans without an ID', () => {
  const loan = (id: string, form: string, filed: string, amount_inr = 5e6) => ({ id, form, filed, lender: 'B Bank', amount_inr })
  const withLoans = (...l: object[]) => { const b = rows(100, 110, 120); return tell({ ...b, filings: [...b.filings, ...l] }) }
  it('says a normal pair only looks related', () => {
    const s = withLoans(loan('L1', 'Loan registered', '2016-05-01'), loan('L2', 'Loan repaid', '2017-02-01'))
    expect(s.issues.find((i) => i.code === 'loan-pair')!.detail).toContain('we can’t be sure they are the same loan')
  })
  it('prefers an earlier registration when two loans look alike', () => {
    const s = withLoans(loan('L3', 'Loan registered', '2017-09-01'), loan('L1', 'Loan registered', '2016-05-01'), loan('L2', 'Loan repaid', '2017-02-01'))
    expect(codes(s)).toEqual(expect.arrayContaining(['loan-pair', 'loan-open']))
    expect(codes(s)).not.toContain('loan-dates')
  })
})
