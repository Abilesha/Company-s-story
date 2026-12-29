/** Shared shapes for the pipeline. Nothing in src/core may import React or src/ui. */

export type FormKind =
  | 'incorporation' | 'accounts' | 'annual-return' | 'share-allotment'
  | 'loan-registered' | 'loan-repaid' | 'director-left' | 'director-joined' | 'other'

/** An Indian financial year, 1 April to 31 March. `start` 2019 means 2019-20. */
export interface FinancialYear { start: number; label: string }

export interface RawRecord { index: number; value: Record<string, unknown> }
export interface UnreadableRecord { index: number; reason: string; original: string }

export interface FilingsFile {
  company: string
  note: string | null
  total: number
  records: RawRecord[]
  unreadable: UnreadableRecord[]
}

export interface AccountFigures {
  /** Whole rupees, converted only from the unit the filing states. */
  revenue: number | null
  profit: number | null
  unit: string | null
  unitKnown: boolean
  /** The figures exactly as filed, for example "8.91 lakhs". */
  revenueAsFiled: string
  profitAsFiled: string
}

export interface Filing {
  /** Unique per record. Two records may share an id, but never a key. */
  key: string
  index: number
  id: string
  kind: FormKind
  form: string
  filed: string | null
  filedAsWritten: string
  statedYear: FinancialYear | null
  yearAsWritten: string
  accounts: AccountFigures | null
  directors: string[]
  person: string | null
  lender: string | null
  amount: number | null
  shares: number | null
  shareholders: number | null
  markedRevised: boolean
  original: Record<string, unknown>
}

/** `check`: changes how far a reader should trust something. `note`: context. */
export type Severity = 'check' | 'note'

export interface Issue {
  code: string
  severity: Severity
  title: string
  detail: string
  /** The filings side by side, when the point is how they relate. */
  items?: string[]
  handling: string
  filingKeys: string[]
  years: string[]
}

export type Disposition = 'used' | 'repeat' | 'replaced' | 'unreadable'

export interface LedgerEntry {
  index: number
  key: string
  id: string
  form: string
  filed: string | null
  disposition: Disposition
  flagged: boolean
  year: string | null
  reason: string
  original: unknown
}

/**
 * Every year keeps the figures it was filed with. The status says only whether they suit comparison.
 *
 * comparable   accounts exist and no check raised a doubt. It does not mean anyone verified them
 * flagged      accounts exist, but a figure is out of line, unreadable or disputed
 * missing      this file has no accounts for the year, which says nothing about performance
 */
export type YearStatus = 'comparable' | 'flagged' | 'missing'

/** Only comparable years ever receive a label. */
export type YearLabel = 'start' | 'growth' | 'steady' | 'setback' | 'rebuilding' | 'recovery'

export interface Comparison {
  against: FinancialYear
  consecutive: boolean
  previousRevenue: number
  previousProfit: number | null
  /** current / previous, null when the previous year had no sales */
  ratio: number | null
}

export interface YearFigures {
  year: FinancialYear
  status: YearStatus
  filing: Filing | null
  /** Accounts that disagree with nothing to say which is right. Empty in every other year. */
  versions: Filing[]
  revenue: number | null
  profit: number | null
  margin: number | null
  label: YearLabel | null
  comparison: Comparison | null
}

export interface StoryEvent { filingKey: string; filed: string | null; text: string; flagged: boolean }

export interface StoryYear extends YearFigures {
  sentence: string
  /** A few words about this year alone, shown beside its figures. */
  caption: string | null
  events: StoryEvent[]
  filings: Filing[]
  issues: Issue[]
}

export type SegmentKind = YearLabel | 'missing' | 'flagged' | 'timeline'

export interface Segment {
  id: string
  kind: SegmentKind
  title: string
  shortTitle: string
  summary: string
  years: StoryYear[]
}

export interface Fact { label: string; value: string; detail: string }

export interface CompanyStory {
  company: string
  fileNote: string | null
  mode: 'story' | 'timeline' | 'empty'
  /** Background about the company, only as far as the filings go. */
  details: { label: string; value: string }[]
  headline: string
  /** The same finding in fewer words, for the top of the page. Same limits, same caveat. */
  shortHeadline: string
  summary: string
  facts: Fact[]
  latest: StoryYear | null
  years: StoryYear[]
  segments: Segment[]
  unplaced: Filing[]
  attention: Issue[]
  issues: Issue[]
  ledger: LedgerEntry[]
  counts: { total: number; repeats: number; replaced: number; unreadable: number; used: number; flagged: number }
}
