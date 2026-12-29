import { describe, expect, it } from 'vitest'
import { storyFromText } from '../src/core'
import { money } from '../src/core/format'
import { parseDate, parseFinancialYear, yearOfDate } from '../src/core/normalise/dates'
import { parseNumber, toRupees } from '../src/core/normalise/money'
import { sampleText, tell, TODAY } from './helpers'

describe('files we cannot read get a plain message', () => {
  it.each([
    ['', 'This file is empty'],
    ['{"company": "A", "fil', 'This file isn’t valid JSON'],
    ['"hello"', 'This file doesn’t hold a company’s filings'],
    ['null', 'This file doesn’t hold a company’s filings'],
    ['{"company":"A"}', 'We can’t find any filings in this file'],
    ['{"company":"A","filings":{}}', 'The filings aren’t in a list'],
    [JSON.stringify({ filings: Array(5001).fill({}) }), 'This file has too many filings'],
  ])('%#', (text, title) => {
    expect(storyFromText(text, TODAY)).toMatchObject({ ok: false, title })
  })
  it('accepts an empty list and a bare list', () => {
    expect(tell(sampleText('empty')).mode).toBe('empty')
    expect(tell([{ id: 'X1', form: 'Incorporation', filed: '2020-05-01' }]).company).toBe('Unnamed company')
  })
  it('handles 5,000 records', () => {
    const filings = Array.from({ length: 5000 }, (_, i) => ({ id: `E${i}`, form: 'Notice', filed: '2020-05-01' }))
    expect(tell({ company: 'Big', filings }).counts.used).toBe(5000)
  })
})

describe('dates', () => {
  it('reads ISO and day-first dates and rejects impossible ones', () => {
    expect(parseDate('2019-10-29').iso).toBe('2019-10-29')
    expect(parseDate('29/10/2019').iso).toBe('2019-10-29')
    expect(parseDate('05/04/2020').iso).toBe('2020-04-05')
    for (const bad of ['31/02/2020', '2020-13-01', 'soon', '', null, 20200101]) expect(parseDate(bad).iso).toBeNull()
  })
  it('places dates in April to March years', () => {
    expect(yearOfDate('2020-03-31').label).toBe('2019-20')
    expect(yearOfDate('2020-04-01').label).toBe('2020-21')
  })
  it('reads financial years, including the turn of the century', () => {
    expect(parseFinancialYear('1999-00')!.label).toBe('1999-00')
    expect(parseFinancialYear('FY 2016-2017')!.label).toBe('2016-17')
    for (const bad of ['2016-18', '2016', null]) expect(parseFinancialYear(bad)).toBeNull()
  })
})

describe('money', () => {
  it('converts without floating-point dust', () => {
    expect(toRupees(96.4, 'lakhs')).toBe(9_640_000)
    expect(toRupees(6.38, 'Crores')).toBe(63_800_000)
    expect(toRupees(5, 'bags')).toBeNull()
    expect(toRupees(5, undefined)).toBeNull()
  })
  it('reads number-like text', () => {
    expect(parseNumber('1,23,456')).toBe(123456)
    expect(parseNumber('(3.1)')).toBe(-3.1)
    expect(parseNumber('n/a')).toBeNull()
  })
  it('prints Indian units', () => {
    expect([1_840_000, 112_460_000, 77_000, 9_999_999, -310_000].map((n) => money(n))).toEqual(['₹18.4 lakh', '₹11.25 crore', '₹77,000', '₹1 crore', '₹3.1 lakh'])
  })
})
