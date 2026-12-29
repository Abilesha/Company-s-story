/** Problems the owner found while testing the first preview. Written, and seen to fail, before the fixes. */
import { readFileSync } from 'node:fs'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../src/ui/App'
import { tell, year } from './helpers'

afterEach(cleanup)
const file = (name: string) => readFileSync(`tests/fixtures/${name}.json`, 'utf8')

describe('two filings disagree and the later one says “Not revised”', () => {
  const story = tell(file('not-revised'))

  it('does not call the accounts revised', () => {
    expect(story.issues.map((i) => i.code)).not.toContain('revised')
    expect(story.issues.find((i) => i.years.includes('2021-22'))).toMatchObject({ code: 'accounts-conflict', severity: 'check' })
  })

  it('keeps both filings and picks neither for the trend', () => {
    const ledger = story.ledger.filter((l) => l.year === '2021-22')
    expect(ledger.map((l) => [l.id, l.disposition, l.flagged])).toEqual([['C110', 'used', true], ['C115', 'used', true]])
    expect(year(story, '2021-22')).toMatchObject({ status: 'flagged', label: null, revenue: null, profit: null })
    expect(year(story, '2022-23').comparison!.against.label).toBe('2020-21')
  })

  it('shows both sets of figures on the page', () => {
    render(<App initialText={file('not-revised')} />)
    const chart = within(screen.getByRole('region', { name: 'Sales and profit by year' }))
    expect(chart.getByRole('button', { name: /^2021-22/ })).toHaveAccessibleName(/₹1\.2 cr.*₹1\.5 cr/)
    const entry = screen.getByRole('article', { name: '2021-22' })
    for (const figure of ['₹1.2 crore', '₹1.5 crore', '₹10 lakh', '₹6 lakh']) expect(entry).toHaveTextContent(figure)
  })
})

describe('profit is ₹0 in both years', () => {
  const story = tell(file('zero-profit'))

  it('tells the same story in the summary as in the timeline', () => {
    expect(year(story, '2022-23').sentence).toContain('Profit was unchanged at ₹0')
    expect(story.summary).not.toContain('made a profit')
    expect(story.summary).toContain('broke even in both years')
  })

  it('does not claim a profit in the chapter heading or the key figures', () => {
    expect(story.segments.map((s) => s.summary).join(' ')).not.toContain('with a profit')
    expect(story.facts.map((f) => f.detail).join(' ')).not.toContain('kept from every')
  })
})
