import { describe, expect, it } from 'vitest'
import { auditRecords } from '../src/core/story/audit'
import { chapters, codes, company, sampleText, tell, year } from './helpers'

const kinds = (rows: ([number, number] | null)[]) => tell(company(rows)).segments.map((s) => s.kind)
const titles = (rows: ([number, number] | null)[]) => tell(company(rows)).segments.map((s) => s.title)

describe('chapters follow the data', () => {
  it('has no setback or recovery for a company that only grows', () => {
    const s = tell(sampleText('growing'))
    expect(s.segments.map((x) => x.title)).toEqual(['First accounts: a reported profit', 'Sales grew to ₹2.36 crore'])
    expect(s.headline).toBe('Sales rose in every year we could compare')
  })
  it('gives a declining company no happy ending', () => {
    const s = tell(sampleText('declining'))
    expect(s.segments.at(-1)!.title).toBe('Sales fell 62% and losses were reported in 3 years')
    expect(s.headline).toContain('show a loss')
  })
  it('says there is too little data for a trend', () => {
    const s = tell(sampleText('sparse'))
    expect(s.mode).toBe('timeline')
    expect(s.segments.map((x) => x.kind)).toEqual(['timeline'])
  })
  it('calls it rebuilding, not recovery, below the earlier high', () => {
    expect(kinds([[100, 10], [200, 20], [90, -9], [120, 5]])).toEqual(['start', 'growth', 'setback', 'rebuilding'])
  })
  it('treats steady sales as steady', () => {
    expect(kinds([[100, 10], [104, 10], [99, 9]])).toEqual(['start', 'steady'])
  })
  it('does not call early losses a setback while sales grow', () => {
    expect(kinds([[10, -5], [30, -8], [70, -4]])).toEqual(['start', 'growth'])
  })
  it('treats a sharp sales fall as a setback even with a profit', () => {
    expect(kinds([[100, 10], [60, 2]])).toEqual(['start', 'setback'])
  })
  it('handles 40 years', () => {
    const s = tell(sampleText('long'))
    expect(s.years).toHaveLength(40)
    expect(s.segments.length).toBeLessThan(10)
  })
})

describe('missing years are never performance', () => {
  it('puts a gap between two loss years outside both', () => {
    const s = tell(company([[100, 10], [50, -5], null, [30, -9]]))
    expect(chapters(s)).toEqual([['First accounts: a reported profit', '2015-16'], ['Sales fell 50% and a loss was reported', '2016-17'], ['A year we can’t see', '2017-18'], ['Sales fell 40% and a loss was reported', '2018-19']])
    const gap = year(s, '2017-18')
    expect([gap.status, gap.label, gap.revenue]).toEqual(['missing', null, null])
    expect(gap.sentence).toBe('This file has no accounts for this year, so we can’t say whether it went well or badly.')
  })
  it('compares across a gap by naming the year used', () => {
    expect(year(tell(company([[100, 10], null, [150, 12]])), '2017-18').sentence).toContain('Against 2015-16')
  })
})

describe('a chapter that resumes after a year we left out', () => {
  it('claims the highest sales only when the figures support it', () => {
    expect(titles([[100, 10], [120, 12], null, [150, 15]]).at(-1)).toBe('Highest reported sales so far')
    // Growing again, but a later year is higher still.
    expect(titles([[100, 10], [120, 12], null, [150, 15], null, [200, 20]]).slice(3)).toEqual(['Sales grew to ₹1.5 crore', 'A year we can’t see', 'Highest reported sales so far'])
  })
  it('never dresses up a loss as a high', () => {
    expect(titles([[100, 10], [105, -5], null, [130, -6]]).at(-1)).toBe('A loss was reported')
  })
})

describe('off-scale figures', () => {
  it('flags one year far below both neighbours, and only that year', () => {
    const s = tell(company([[500, 50], [6, 0.6], [700, 70]]))
    expect(s.years.map((y) => y.status)).toEqual(['comparable', 'flagged', 'comparable'])
  })
  it('flags one year far above both neighbours', () => {
    expect(year(tell(company([[5, 1], [600, 60], [7, 1]])), '2016-17').status).toBe('flagged')
  })
  it('does not explain away a collapse that lasts', () => {
    const s = tell(company([[580, 58], [600, 60], [20, -30], [18, -9], [15, -4]]))
    expect(s.years.every((y) => y.status === 'comparable')).toBe(true)
    expect(s.segments.at(-1)!.kind).toBe('setback')
  })
  it('flags a latest year that a different unit would explain', () => {
    expect(year(tell(company([[600, 60], [650, 60], [7, 0.7]])), '2017-18').status).toBe('flagged')
  })
})

describe('other problems in the records', () => {
  const base = company([[100, 10], [120, 12]])
  const plus = (...extra: object[]) => tell({ ...base, filings: [...base.filings, ...extra] })
  const second = (note: string | undefined, over: object = {}) =>
    plus({ id: 'Z1', form: 'Accounts', filed: '2018-01-10', financial_year: '2016-17', unit: 'lakhs', revenue: 125, profit: 11, note, ...over })
  it.each([undefined, 'Not revised', 'not yet revised', 'Unrevised', 'Un-revised', 'No amendment', 'Never amended', 'Revision pending', 'To be revised', 'Isn’t revised', 'Revised?', 'Provisional'])('treats the note “%s” as a conflict, not a revision', (note) => {
    const s = second(note)
    expect(codes(s)).toContain('accounts-conflict')
    expect(year(s, '2016-17')).toMatchObject({ status: 'flagged', filing: null })
  })
  it.each(['Revised', 'revised accounts', 'Amended', 'Revision 2', 'Revised after audit'])('accepts the note “%s” as a revision', (note) => {
    expect(year(second(note), '2016-17').filing!.id).toBe('Z1')
  })
  it('does not let a revision settle a year when different accounts were filed after it', () => {
    expect(codes(second('Revised', { filed: '2017-09-01' }))).toContain('accounts-conflict')
  })
  it('does not call it a conflict when both filings give the same figures', () => {
    const s = second(undefined, { unit: 'crores', revenue: 1.2, profit: 0.12 })
    expect(codes(s)).toEqual(expect.arrayContaining(['same-accounts']))
    expect(year(s, '2016-17')).toMatchObject({ status: 'comparable', revenue: 12_000_000 })
  })
  it('counts profits, losses and break-even years separately', () => {
    expect(tell(company([[100, 10], [120, 0], [150, -5]])).summary).toContain('it reported a profit in 1, a loss in 1 and broke even in 1')
  })
  it('keeps both records when one number is used for different filings', () => {
    const s = plus({ id: 'A100', form: 'Share allotment', filed: '2017-05-01', shares: 10 })
    expect(codes(s)).toContain('id-conflict')
    expect(s.counts.used).toBe(3)
  })
  it('does not say a loan is owed or repaid when only one side is on file', () => {
    expect(codes(plus({ id: 'L1', form: 'Loan registered', filed: '2017-05-01', lender: 'B', amount_inr: 5 }))).toContain('loan-open')
    expect(codes(plus({ id: 'L1', form: 'Loan repaid', filed: '2017-05-01', lender: 'B', amount_inr: 5 }))).toContain('loan-unmatched')
  })
  it('flags future dates', () => {
    expect(codes(plus({ id: 'F1', form: 'Annual return', filed: '2031-01-01', financial_year: '2016-17', shareholders: 2 }))).toContain('future-date')
  })
  it('survives messy records without losing any', () => {
    const text = sampleText('messy')
    const s = tell(text)
    expect(auditRecords(JSON.parse(text).filings.length, s)).toMatchObject({ ok: true, accounted: 9 })
    expect(s.counts.unreadable).toBe(3)
    expect(codes(s)).toEqual(expect.arrayContaining(['bad-date', 'unknown-unit', 'accounts-without-year', 'missing-figure', 'unknown-form', 'no-id']))
    expect(year(s, '2018-19').revenue).toBe(12_050_000)
  })
})
