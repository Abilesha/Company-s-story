const MARK = /\b(revised|amended|revision|amendment)\b/i
/** Words that turn a mention of a revision into a denial, a plan or a doubt. */
const DOUBT = /\b(not?|non|un|never|none|nor|without|nil|cannot|pending|awaiting|awaited|proposed|draft|yet|if|whether|may|might|should|needs?|required|requested|to be|will be)\b|n[’']t\b|\?/i

/**
 * True only when the note plainly says these accounts are a revision.
 * When in doubt the answer is no: a missed revision shows both filings with a
 * warning, while a wrongly assumed one would hide a filing.
 */
export const saysRevised = (note: string | null): boolean => note !== null && MARK.test(note) && !DOUBT.test(note)
