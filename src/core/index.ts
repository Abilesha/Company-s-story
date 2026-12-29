import { readFile } from './ingest/readFile'
import { buildStory } from './story/buildStory'
import type { CompanyStory } from './types'

export type * from './types'
export type StoryResult = { ok: true; story: CompanyStory } | { ok: false; title: string; detail: string }

/** Text in, story or plain-language error out. */
export function storyFromText(text: string, today: string): StoryResult {
  const read = readFile(text)
  return read.ok ? { ok: true, story: buildStory(read.file, today) } : read
}
export { highlights, shortFirstYear, shortReason, shortYearNote } from './story/highlights'
