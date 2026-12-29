import type { CompanyStory } from '../types'

export interface AuditResult { ok: boolean; accounted: number; total: number; problems: string[] }

/**
 * Proves that no record was lost. It takes the count from the file itself and
 * checks where each record ended up, instead of trusting the story's own totals.
 */
export function auditRecords(rawTotal: number, story: CompanyStory): AuditResult {
  const problems: string[] = []
  const inYears = new Map<string, number>()
  for (const s of story.segments) for (const y of s.years) for (const f of y.filings) inYears.set(f.key, (inYears.get(f.key) ?? 0) + 1)
  for (const f of story.unplaced) inYears.set(f.key, (inYears.get(f.key) ?? 0) + 1)
  const explained = new Set(story.issues.flatMap((i) => i.filingKeys))

  let accounted = 0
  for (let index = 0; index < rawTotal; index++) {
    const entries = story.ledger.filter((l) => l.index === index)
    const name = `Record ${index + 1}`
    if (entries.length !== 1) { problems.push(`${name} is listed ${entries.length} times`); continue }
    const e = entries[0]!
    const shown = inYears.get(e.key) ?? 0
    if (e.disposition === 'used' && shown !== 1) problems.push(`${name} (${e.id}) is shown ${shown} times in the story`)
    else if (e.disposition !== 'used' && shown !== 0) problems.push(`${name} (${e.id}) was set aside but still appears in the story`)
    else if ((e.disposition === 'repeat' || e.disposition === 'replaced') && !explained.has(e.key)) problems.push(`${name} (${e.id}) was set aside without an explanation`)
    else accounted++
  }
  if (story.ledger.length !== rawTotal) problems.push(`The list has ${story.ledger.length} entries for ${rawTotal} records`)
  return { ok: problems.length === 0, accounted, total: rawTotal, problems }
}
