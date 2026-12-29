/** Prints where every record in a filings file ended up. Usage: npm run audit [-- path/to/file.json] */
import { readFileSync } from 'node:fs'
import { storyFromText } from '../src/core'
import { auditRecords } from '../src/core/story/audit'

const path = process.argv[2] ?? 'src/data/filings.json'
const text = readFileSync(path, 'utf8')
const result = storyFromText(text, new Date().toISOString().slice(0, 10))
if (!result.ok) { console.error(`${result.title}. ${result.detail}`); process.exit(1) }
const { story } = result
const parsed = JSON.parse(text)
const audit = auditRecords((Array.isArray(parsed) ? parsed : parsed.filings).length, story)

console.log(`${story.company}\n`)
for (const l of story.ledger) console.log([String(l.index + 1).padStart(3), l.id.padEnd(8), l.form.padEnd(16), (l.year ?? '-').padEnd(8), l.disposition.padEnd(11), l.flagged ? 'FLAGGED' : ''].join(' '))
console.log('\nChapters')
for (const s of story.segments) console.log(`  ${s.title.padEnd(26)} ${s.years.map((y) => y.year.label).join(', ')}`)
console.log('\nCounts', story.counts)
console.log(`\n${audit.ok ? 'PASS' : 'FAIL'}: ${audit.accounted} of ${audit.total} records accounted for`)
audit.problems.forEach((p) => console.log(`  - ${p}`))
process.exit(audit.ok ? 0 : 1)
