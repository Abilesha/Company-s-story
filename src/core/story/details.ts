import type { CompanyStory, Filing } from '../types'
import { count, list, longDate, money } from '../format'
import { describeActivity } from './activity'

export function companyDetails(company: string, used: Filing[]): CompanyStory['details'] {
  const out: CompanyStory['details'] = []
  const born = used.find((f) => f.kind === 'incorporation')
  if (born?.filed) out.push({ label: 'Incorporation filed', value: `${longDate(born.filed)}${born.amount === null ? '' : `, with ${money(born.amount)} of capital`}` })

  const board = directors(used, born)
  if (board.length > 0) out.push({ label: 'Directors named in these filings, after the changes filed', value: list(board) })

  const counted = used.filter((f) => f.kind === 'annual-return' && f.shareholders !== null && f.statedYear).sort((a, b) => a.statedYear!.start - b.statedYear!.start).at(-1)
  if (counted) out.push({ label: 'Shareholders', value: `${count(counted.shareholders!)} in the ${counted.statedYear!.label} annual return` })

  out.push({ label: 'What it does', value: describeActivity(company) })
  return out
}

/** Needs the founding directors and a date and name on every change. Otherwise we would be guessing. */
function directors(used: Filing[], born: Filing | undefined): string[] {
  const changes = used.filter((f) => f.kind === 'director-left' || f.kind === 'director-joined')
  if (!born || born.directors.length === 0 || changes.some((f) => !f.filed || !f.person)) return []
  const board = new Set(born.directors)
  for (const f of changes.sort((a, b) => a.filed!.localeCompare(b.filed!) || a.index - b.index)) {
    if (f.kind === 'director-left') board.delete(f.person!)
    else board.add(f.person!)
  }
  return [...board]
}
