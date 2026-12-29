/** The shorter page may fold explanations away, but never the fact that something needs checking. */
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { highlights } from '../src/core'
import { App } from '../src/ui/App'
import { company, mainText, sampleText, tell } from './helpers'

afterEach(cleanup)
const names = ['spike', 'revised', 'fast', 'growing', 'declining', 'sparse', 'messy', 'long']

describe('with nothing opened', () => {
  it.each(['main', ...names])('every doubtful year in %s still carries its warning', (name) => {
    const text = name === 'main' ? mainText : sampleText(name)
    render(<App initialText={text} />)
    for (const y of tell(text).years) {
      const row = screen.queryByRole('article', { name: y.year.label })
      if (!row) continue
      expect(within(row).getAllByRole('button')[0]).toHaveAttribute('aria-expanded', 'false')
      if (y.status === 'missing') expect(row).toHaveTextContent('No accounts in this file')
      for (const i of y.issues.filter((c) => c.severity === 'check' && c.code !== 'missing-accounts')) expect(row).toHaveTextContent(i.title)
    }
  })
})

describe('the heading', () => {
  const heading = (text: string) => { render(<App initialText={text} />); return screen.getByRole('heading', { level: 1 }).textContent }
  it('is shorter, and the longer sentence is still in the paragraph', () => {
    expect(heading(mainText)).toBe('Highest reported sales so far, after a loss in 2019-20')
    expect(screen.getByText('Read this as a paragraph').closest('details')).toHaveTextContent('After a reported loss in 2019-20, sales rose to the highest reported so far.')
  })
  it('never claims the highest reported sales when a higher figure was reported', () => {
    const flagged = tell(company([[100, 5], [90, -4], [110, 6], [5000, 7], [120, 8]]))
    expect(flagged.shortHeadline).toBe('Sales rose to ₹1.2 crore, after a loss in 2016-17. A higher ₹50 crore for 2018-19 is flagged')
  })
})

describe('a first year that may be short', () => {
  const NOTE = 'accounts may cover less than a full year.'
  const born = { id: 'B1', form: 'Incorporation', filed: '2015-12-01', capital: 1, unit: 'lakhs' }
  const story = (filed: string) => JSON.stringify(company([[10, 1], [40, 4], [60, 6]], [{ ...born, filed }]))

  it('says so beside the total growth and the first chapter that uses it, with nothing opened', () => {
    for (const text of [mainText, story('2015-12-01')]) {
      const first = tell(text).years[0]!.year.label
      render(<App initialText={text} />)
      expect(screen.getByRole('region', { name: 'In short' }).querySelector('.highlights')).toHaveTextContent(`The ${first} ${NOTE}`)
      expect(screen.getByRole('region', { name: /^Sales (grew|rose)/ })).toHaveTextContent(`The ${first} ${NOTE}`)
      cleanup()
    }
  })
  it('says nothing when the first year was a full one', () => {
    render(<App initialText={story('2015-04-05')} />)
    expect(document.body).not.toHaveTextContent(NOTE)
  })
})

describe('the warning box', () => {
  it('explains in place, and moves the keyboard to the year only when asked', async () => {
    render(<App initialText={mainText} />)
    const why = screen.getByRole('button', { name: 'Sales for 2023-24 look out of line' })
    why.focus()
    await userEvent.keyboard('{Enter}')
    expect(why).toHaveAttribute('aria-expanded', 'true')
    expect(why).toHaveFocus()
    expect(screen.getByText(/That is about 99% below/, { selector: '.warning-more p' })).toBeVisible()
    expect(screen.getByRole('article', { name: '2023-24' }).querySelector('.sources')).toBeNull()

    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Go to 2023-24 and its filings' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    const row = within(screen.getByRole('article', { name: '2023-24' })).getByRole('button', { name: /^2023-24/ })
    expect(row).toHaveFocus()
    expect(row).toHaveAttribute('aria-expanded', 'true')
  })
  it('moves the keyboard along from the chart and from the folded years too', async () => {
    render(<App initialText={sampleText('long')} />)
    await userEvent.click(screen.getByRole('button', { name: /^Show \d+ earlier years/ }))
    expect(document.activeElement!.closest('article')).toHaveAccessibleName('1985-86')
    const chart = within(screen.getByRole('region', { name: 'Sales and profit by year' }))
    await userEvent.click(chart.getByRole('button', { name: /^2024-25/ }))
    expect(document.activeElement!.closest('article')).toHaveAccessibleName('2024-25')
  })
})

describe('opening', () => {
  it('opens one year in place, then all of them', async () => {
    render(<App initialText={mainText} />)
    const row = screen.getByRole('article', { name: '2023-24' })
    await userEvent.click(within(row).getByRole('button', { name: /^2023-24/ }))
    expect(row).toHaveTextContent('Nothing in the file settles it.')
    await userEvent.click(screen.getByRole('button', { name: 'Open all years' }))
    for (const y of tell(mainText).years) expect(screen.getByRole('article', { name: y.year.label })).toHaveTextContent(y.sentence)
    await userEvent.click(screen.getByRole('button', { name: 'Close all years' }))
    expect(row).not.toHaveTextContent('Nothing in the file settles it.')
  })
})

describe('the three highlights', () => {
  const values = (rows: ([number, number] | null)[]) => highlights(tell(company(rows))).map((h) => [h.value, h.detail])
  it('sum up the supplied file', () => {
    expect(highlights(tell(mainText)).map((h) => `${h.label}: ${h.value}. ${h.detail}`)).toEqual([
      'Sales: ₹18.4 lakh to ₹11.25 crore. About 61 times as much, 2016-17 to 2024-25',
      'Profit per ₹100 of sales: About ₹9. ₹1.02 crore profit in 2024-25',
      'Years with a loss: 2 of 7. 2016-17 and 2019-20',
    ])
  })
  it('handle a loss, break-even and a single year', () => {
    expect(values([[100, 5], [90, 0], [60, -6]])).toEqual([['₹1 crore to ₹60 lakh', 'Down 40%, 2015-16 to 2017-18'], ['About ₹10', '₹6 lakh loss in 2017-18'], ['1 of 3', '2017-18; broke even in 1']])
    expect(values([[100, 5], [100, 0]])[1]).toEqual(['Broke even', 'neither a profit nor a loss'])
    expect(values([[100, 5]])).toHaveLength(2)
  })
  it('say so when newer accounts exist but are flagged', () => {
    expect(highlights(tell(sampleText('messy')))[0]!.detail).toContain('Later accounts are flagged')
  })
})
