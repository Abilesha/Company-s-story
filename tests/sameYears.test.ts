/** A sentence must check exactly the years it names, and two lines side by side must not contradict each other. */
import { describe, expect, it } from 'vitest'
import { company, mainText, sampleText, tell, year } from './helpers'

type Rows = ([number, number | null] | null)[]
const growth = (rows: Rows) => tell(company(rows as ([number, number] | null)[])).segments.find((s) => s.kind === 'growth')!.summary

describe('the growth summary covers the first year it names', () => {
  it('includes the 2016-17 loss in the supplied file', () => {
    const chapter = tell(mainText).segments.find((s) => s.title === 'Sales grew to ₹2.15 crore')!
    expect(chapter.summary).toBe('Sales grew to about 12 times the earlier level between 2016-17 and 2018-19, going from a loss in 2016-17 to a profit in each later year.')
  })
  it('does the same for another company that starts with a loss', () => {
    expect(growth([[50, -6], [80, 4], [130, 9]])).toBe('Sales more than doubled between 2015-16 and 2017-18, going from a loss in 2015-16 to a profit in each later year.')
  })
  it('includes a first year that broke even', () => {
    expect(growth([[50, 0], [80, 4], [130, 9]])).toContain('going from breaking even in 2015-16 to a profit in each later year.')
  })
  it('still says every year when that is true', () => {
    expect(growth([[50, 3], [80, 4], [130, 9]])).toContain('with a profit reported every year.')
  })
  it('says when the first year has no profit figure', () => {
    expect(growth([[50, null], [80, 4], [130, 9]])).toContain('with a profit reported in every year that gives a profit figure. The 2015-16 accounts give none.')
  })
  it('does not say every year across a year that was left out', () => {
    expect(growth([[50, 3], null, [80, 4], [130, 9]])).toContain('with a profit reported in every year we could compare.')
  })
  it('covers a loss that lasts into the chapter, and a mixed one', () => {
    expect(growth([[50, -6], [80, -4], [130, 9]])).toContain('going from a loss in 2015-16 and 2016-17 to a profit in 2017-18.')
    expect(growth([[50, -6], [80, 4], [130, 0], [200, 5]])).toContain('with a profit in 2 years, a loss in 1 and break-even results in 1.')
  })
  it('does the same when the whole company broke even', () => {
    expect(growth([[50, 0], [80, 0], [130, 0]])).toContain('breaking even every year.')
  })
  it('says “each year” of steady sales only when no year was left out', () => {
    const steady = (rows: ([number, number] | null)[]) => tell(company(rows)).segments.at(-1)!.summary
    expect(steady([[100, 9], [104, 9], [107, 9]])).toBe('Sales changed by less than 10% each year.')
    expect(steady([[100, 9], null, [104, 9]])).toBe('Sales changed by less than 10% between 2015-16 and 2017-18. There are no accounts for 2016-17 in between, so this isn’t a one-year change.')
  })
})

describe('rounding does not contradict the rule next to it', () => {
  it('shows 9.7% beside “less than 10%”', () => {
    const s = tell(sampleText('revised'))
    expect(s.segments[1]!.summary).toContain('less than 10%')
    expect(year(s, '2020-21').sentence).toContain('Sales rose 9.7%,')
    expect(JSON.stringify(s.years.map((y) => y.sentence))).not.toMatch(/ 10%/)
  })
  it('does the same for a fall, and right up against the limit', () => {
    expect(year(tell(company([[1000, 9], [904, 8]])), '2016-17').sentence).toContain('Sales fell 9.6%,')
    expect(year(tell(company([[10000, 9], [10998, 8]])), '2016-17').sentence).toContain('Sales rose just under 10%,')
  })
  it('never says a figure changed from one amount to the same amount', () => {
    const { sentence } = year(tell(company([[412.9, 102.1], [630, 102.4]])), '2016-17')
    expect(sentence).toContain('Profit rose from ₹1.021 crore to ₹1.024 crore.')
  })
})

describe('every company, not just the examples', () => {
  // A small repeatable generator, so a failure can be reproduced.
  const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

  it('only says every year when every year it names agrees (2,000 made-up companies)', {timeout:15000}, () => {
    let checked = 0
    for (let seed = 1; seed <= 2000; seed++) {
      const next = random(seed * 7919)
      let sales = 50 + next() * 100
      const rows = Array.from({ length: 3 + Math.floor(next() * 5) }, (): [number, number] | null => {
        sales *= 0.8 + next()
        return next() < 0.1 ? null : [Math.round(sales), [-5, 0, 6, 9][Math.floor(next() * 4)]!]
      })
      const story = tell(company(rows))
      for (const { summary } of story.segments) {
        const range = /between (\S+) and (\d{4}-\d{2})/.exec(summary)
        if (!range) continue
        const named = story.years.filter((y) => y.year.label >= range[1]! && y.year.label <= range[2]! && y.status === 'comparable')
        const profits = named.map((y) => y.profit!)
        checked++
        if (/a profit reported/.test(summary)) expect(profits.every((p) => p > 0), summary).toBe(true)
        if (/a loss reported/.test(summary)) expect(profits.every((p) => p < 0), summary).toBe(true)
        const turn = /going from (?:a )?(profit|loss|breaking even) .* to (?:a )?(profit|loss|breaking even) in/.exec(summary)
        if (turn) {
          const sign = (w: string) => (w === 'profit' ? 1 : w === 'loss' ? -1 : 0)
          expect([Math.sign(profits[0]!), Math.sign(profits.at(-1)!)], summary).toEqual([sign(turn[1]!), sign(turn[2]!)])
        }
        if (/reported every year/.test(summary)) expect(named.length, summary).toBe(Number(range[2]!.slice(0, 4)) - Number(range[1]!.slice(0, 4)) + 1)
      }
    }
    expect(checked).toBeGreaterThan(1000)
  })
})
