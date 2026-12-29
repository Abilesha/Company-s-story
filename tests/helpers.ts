import { readFileSync } from 'node:fs'
import { storyFromText, type CompanyStory } from '../src/core'

export const TODAY = '2026-12-28'
export const mainText = readFileSync('src/data/filings.json', 'utf8')
export const sampleText = (name: string) => readFileSync(`src/data/samples/${name}.json`, 'utf8')

export function tell(input: string | object): CompanyStory {
  const result = storyFromText(typeof input === 'string' ? input : JSON.stringify(input), TODAY)
  if (!result.ok) throw new Error(result.title)
  return result.story
}

export const fy = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`

/** Accounts for consecutive years from 2015-16, in lakhs. Null leaves that year out. */
export const company = (rows: ([number, number] | null)[], extra: object[] = []) => ({
  company: 'Test Private Limited',
  filings: [...rows.flatMap((r, i) => (r ? [{ id: `A${100 + i * 10}`, form: 'Accounts', filed: `${2016 + i}-10-28`, financial_year: fy(2015 + i), unit: 'lakhs', revenue: r[0], profit: r[1] }] : [])), ...extra],
})

export const chapters = (s: CompanyStory) => s.segments.map((g) => [g.title, ...g.years.map((y) => y.year.label)])
export const year = (s: CompanyStory, label: string) => s.years.find((y) => y.year.label === label)!
export const codes = (s: CompanyStory) => s.issues.map((i) => i.code)
