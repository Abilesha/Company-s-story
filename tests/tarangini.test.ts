/** The supplied file, checked against figures worked out by hand from the JSON. */
import { describe, expect, it } from 'vitest'
import { auditRecords } from '../src/core/story/audit'
import { chapters, mainText, tell, year } from './helpers'

const story = tell(mainText)
const rawTotal = JSON.parse(mainText).filings.length as number

describe('the supplied file', () => {
  it('accounts for all 19 records', () => {
    expect(rawTotal).toBe(19)
    expect(auditRecords(rawTotal, story)).toEqual({ ok: true, accounted: 19, total: 19, problems: [] })
    expect(story.counts).toEqual({ total: 19, repeats: 1, replaced: 1, unreadable: 0, used: 17, flagged: 3 })
  })

  it('has an audit that really fails when a record goes missing', () => {
    const lost = { ...story, segments: story.segments.slice(1) }
    expect(auditRecords(rawTotal, lost).ok).toBe(false)
    expect(auditRecords(rawTotal + 1, story).ok).toBe(false)
  })

  it('converts every unit to rupees', () => {
    expect(story.years.map((y) => [y.year.label, y.revenue, y.profit])).toEqual([
      ['2016-17', 1_840_000, -310_000],
      ['2017-18', 9_640_000, 410_000],
      ['2018-19', 21_470_000, 1_820_000],
      ['2019-20', 19_830_000, -2_260_000],
      ['2020-21', null, null],
      ['2021-22', 41_290_000, 2_980_000],
      ['2022-23', 63_800_000, 5_400_000],
      ['2023-24', 891_000, 77_000],
      ['2024-25', 112_460_000, 10_230_000],
    ])
  })

  it('derives the chapters and keeps the gap and the doubtful year outside them', () => {
    expect(chapters(story)).toEqual([
      ['First accounts: a reported loss', '2016-17'],
      ['Sales grew to ₹2.15 crore', '2017-18', '2018-19'],
      ['Sales fell 8% and a loss was reported', '2019-20'],
      ['A year we can’t see', '2020-21'],
      ['Back to profit, with sales past their earlier high', '2021-22', '2022-23'],
      ['A year to double-check', '2023-24'],
      ['Highest reported sales so far', '2024-25'],
    ])
  })

  it('keeps ₹8.91 lakh as filed and draws nothing from it', () => {
    const y = year(story, '2023-24')
    expect(y.status).toBe('flagged')
    expect(y.label).toBeNull()
    expect(y.comparison).toBeNull()
    expect(y.filing!.accounts!.revenueAsFiled).toBe('8.91 lakhs')
    expect(year(story, '2024-25').comparison!.against.label).toBe('2022-23')
    expect(JSON.stringify(story)).not.toContain('8.91 crore')
  })

  it('uses the revised accounts for 2021-22', () => {
    expect(year(story, '2021-22').filing!.id).toBe('S1171')
    expect(story.ledger.find((l) => l.id === 'S1166')!.disposition).toBe('replaced')
  })

  it('shows both loan filings, says the match is not proven, and guesses no date', () => {
    const loan = story.issues.find((i) => i.code === 'loan-dates')!
    expect(loan.title).toBe('Loan dates need checking')
    expect(loan.items).toEqual([
      'S1190, Loan repaid: filed 30 June 2019, ₹1.2 crore, Sample Bank',
      'S1102, Loan registered: filed 20 January 2020, ₹1.2 crore, Sample Bank',
    ])
    expect(loan.detail).toBe('The bank and amount match, but neither filing has a loan ID, so these may be one loan or two. If they are the same loan, the repayment was filed almost seven months before the registration, which is unusual.')
    expect(JSON.stringify(story)).not.toMatch(/falls between|dated wrongly/)
    expect(story.ledger.find((l) => l.id === 'S1190')).toMatchObject({ filed: '2019-06-30', year: '2019-20', flagged: true })
  })

  it('explains beside the count why 7 of 9 years are compared', () => {
    expect(story.summary).toContain('It reported a loss in 2 of the 7 years we could compare. The history covers 9 years, 2016-17 to 2024-25, but we left out 2: 2020-21 has no accounts in this file, and the ₹8.91 lakh reported for 2023-24 is flagged.')
  })

  it('calls nothing confirmed, and does not call the later years a recovery', () => {
    expect(story.headline).toBe('After a reported loss in 2019-20, sales rose to the highest reported so far')
    const told = { ...story, ledger: [] }
    expect(JSON.stringify(told, (k, v) => (['label', 'kind', 'id', 'code'].includes(k) ? undefined : v))).not.toMatch(/confirm|recover|setback|rely on/i)
  })

  it('keeps the December 2020 director change in the year without accounts', () => {
    expect(year(story, '2020-21').events.map((e) => e.text)).toEqual(['Arvind Rao left the board.', 'Farah Khan joined the board.'])
  })

  it('names the skipped year instead of suggesting an unbroken recovery', () => {
    const last = story.segments.at(-1)!
    expect(last.summary).toBe('Sales rose 76% between 2022-23 and 2024-25. The 2023-24 figures in between are flagged, so this isn’t a one-year change.')
    expect(JSON.stringify(story)).not.toMatch(/continues/i)
  })

  it('gives company details only as far as the filings go', () => {
    expect(story.details.map((d) => d.value)).toEqual(expect.arrayContaining(['11 July 2016, with ₹1 lakh of capital', 'Meera Joshi and Farah Khan', '5 in the 2022-23 annual return']))
  })

  it('does not claim to know the business or the reason for the loss', () => {
    expect(story.details.find((d) => d.label === 'What it does')!.value).toBe('Its name includes “Packaging”, but none of these filings describe what the business does.')
    expect(year(story, '2019-20').sentence).toContain('The filings don’t say why.')
  })
})
