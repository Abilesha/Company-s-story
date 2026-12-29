import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../src/ui/App'
import { mainText, sampleText } from './helpers'

afterEach(cleanup)
const chart = () => within(screen.getByRole('region', { name: 'Sales and profit by year' }))

describe('the page', () => {
  it('connects the chart to the timeline and the source filings', async () => {
    render(<App initialText={mainText} />)
    await userEvent.click(chart().getByRole('button', { name: /^2019-20/ }))
    expect(screen.getByTestId('readout')).toHaveTextContent('2019-20')
    expect(screen.getByTestId('readout')).toHaveTextContent('₹22.6 lakh')
    const year = screen.getByRole('article', { name: '2019-20' })
    expect(year).toHaveClass('active')
    expect(within(year).getByText(/Filed 12 January 2021/)).toBeInTheDocument()
    expect(within(year).getByText('As filed: sales 198.3 lakhs, profit -22.6 lakhs')).toBeInTheDocument()
  })

  it('opens exactly the right filings for every year', async () => {
    render(<App initialText={mainText} />)
    const expected: Record<string, string[]> = {
      '2016-17': ['S1001', 'S1014', 'S1015'], '2017-18': ['S1042', 'S1043'], '2018-19': ['S1077', 'S1081'],
      '2019-20': ['S1190', 'S1102', 'S1129'], '2020-21': ['S1130', 'S1131'], '2021-22': ['S1171'],
      '2022-23': ['S1204', 'S1205'], '2023-24': ['S1239'], '2024-25': ['S1266'],
    }
    for (const [label, ids] of Object.entries(expected)) {
      await userEvent.click(chart().getByRole('button', { name: new RegExp(`^${label}`) }))
      const shown = [...screen.getByRole('article', { name: label }).querySelectorAll('.sources > li > p:first-child')].map((p) => /S\d+/.exec(p.textContent!)![0])
      expect(shown).toEqual(ids)
    }
  })

  it('labels both charts where they are drawn', () => {
    render(<App initialText={mainText} />)
    expect(chart().getByText('Profit and loss').parentElement).toHaveTextContent(/zoomed in about 5×/)
    expect(chart().getAllByText('Sales').length).toBeGreaterThan(1)
  })

  it('says a missing year is not a bad year', async () => {
    render(<App initialText={mainText} />)
    await userEvent.click(chart().getByRole('button', { name: '2020-21: no accounts in this file' }))
    expect(screen.getByTestId('readout')).toHaveTextContent('This doesn’t mean a bad year')
  })

  it('lists all 19 records', () => {
    render(<App initialText={mainText} />)
    const records = screen.getByText('See all 19 records').closest('details')!
    expect(records.querySelectorAll('ol > li')).toHaveLength(19)
  })

  it('opens an uploaded file, then recovers from a broken one', async () => {
    render(<App initialText={mainText} />)
    const upload = async (text: string) => {
      await userEvent.click(screen.getByRole('button', { name: 'Open another company' }))
      await userEvent.upload(screen.getByLabelText('Choose a JSON file'), new File([text], 'f.json', { type: 'application/json' }))
    }
    await upload(sampleText('growing'))
    expect(await screen.findByText('Nilgiri Dairy Private Limited')).toBeInTheDocument()
    await upload('{ broken')
    expect(await screen.findByRole('alert')).toHaveTextContent('This file isn’t valid JSON')
    await userEvent.click(screen.getByRole('button', { name: 'Back to the example' }))
    expect(screen.getByText('Tarangini Packaging Private Limited')).toBeInTheDocument()
  })

  it.each(['spike', 'revised', 'fast', 'growing', 'declining', 'sparse', 'messy', 'empty', 'long'])('renders the %s sample', (name) => {
    render(<App initialText={sampleText(name)} />)
    expect(screen.getByRole('heading', { level: 1 })).not.toBeEmptyDOMElement()
  })

  it('folds old years away and unfolds them when one is chosen', async () => {
    render(<App initialText={sampleText('long')} />)
    expect(screen.queryByRole('article', { name: '1990-91' })).toBeNull()
    await userEvent.click(chart().getByRole('button', { name: /^1990-91/ }))
    expect(screen.getByRole('article', { name: '1990-91' })).toHaveClass('active')
  })

  it('treats names in a file as text, never as markup', () => {
    render(<App initialText={JSON.stringify({ company: '<img src=x onerror=alert(1)>', filings: [] })} />)
    expect(document.querySelector('main img')).toBeNull()
  })
})
