import type { FilingsFile, RawRecord, UnreadableRecord } from '../types'

export const MAX_BYTES = 5 * 1024 * 1024
export const MAX_RECORDS = 5000

export type ReadResult =
  | { ok: true; file: FilingsFile }
  | { ok: false; title: string; detail: string }

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const preview = (v: unknown) => {
  const text = JSON.stringify(v) ?? String(v)
  return text.length > 200 ? `${text.slice(0, 200)}…` : text
}

const fail = (title: string, detail: string): ReadResult => ({ ok: false, title, detail })

/** Step 1. Turns text into records, or explains in plain words why it cannot. */
export function readFile(text: string): ReadResult {
  if (text.trim() === '') return fail('This file is empty', 'There is nothing in it to read. Choose a JSON file that holds a company’s filings.')
  if (text.length > MAX_BYTES) return fail('This file is too large', 'The limit is 5 MB. A company’s list of filings is normally a few kilobytes.')

  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return fail('This file isn’t valid JSON', 'It may be cut short, or be another kind of file, such as a PDF or a spreadsheet, with a .json name.')
  }

  // A bare list of filings is accepted too. It just has no company name.
  const root = Array.isArray(data) ? { filings: data as unknown[] } : data
  if (!isObject(root)) return fail('This file doesn’t hold a company’s filings', 'It is valid JSON, but we expected a company name and a list called “filings”.')
  if (!('filings' in root)) return fail('We can’t find any filings in this file', 'It needs a list called “filings”. The file opened correctly, but that list isn’t there.')
  if (!Array.isArray(root.filings)) return fail('The filings aren’t in a list', '“filings” should be a list of records, and in this file it is something else.')
  if (root.filings.length > MAX_RECORDS) return fail('This file has too many filings', `It lists ${root.filings.length.toLocaleString('en-IN')} records and the limit is ${MAX_RECORDS.toLocaleString('en-IN')}.`)

  const records: RawRecord[] = []
  const unreadable: UnreadableRecord[] = []
  root.filings.forEach((value: unknown, index: number) => {
    if (!isObject(value)) unreadable.push({ index, reason: 'This entry isn’t a filing record.', original: preview(value) })
    else if (Object.keys(value).length === 0) unreadable.push({ index, reason: 'This record is blank.', original: '{}' })
    else records.push({ index, value })
  })

  const company = 'company' in root && typeof root.company === 'string' ? root.company.trim() : ''
  const note = 'note' in root && typeof root.note === 'string' ? root.note.trim() : ''
  return {
    ok: true,
    file: { company: company || 'Unnamed company', note: note || null, total: root.filings.length, records, unreadable },
  }
}
