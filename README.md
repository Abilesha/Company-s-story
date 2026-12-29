# Company story

Turns a company's filings into a story a business owner can follow in a minute. Give it any JSON file in the same format and it works out the chapters, chart, timeline and data warnings from that file.

Live site: https://abilesha.github.io/Company-s-story/

## Run it

Needs Node 22.12 or newer.

```
npm install
npm run dev            # open the address it prints
npm test               # all tests
npm run lint
npm run build          # production site in dist/
npm run preview        # opens that production site locally
npm run build:preview  # the whole site as one HTML file in dist-preview/
npm run audit          # shows where every record in the file ended up
npm run audit -- path/to/other.json
```

## Publishing

Every push to `main` runs `.github/workflows/deploy.yml`: tests, lint, production build, then GitHub Pages. If any step fails, the live site stays as it was. The site's path, `/Company-s-story/`, is set once in `vite.config.ts` and must match the repository name.

## How a file becomes a story

| Step | Folder | Job |
|---|---|---|
| 1. Read | `src/core/ingest` | Opens the file, or explains in plain words why it can't |
| 2. Clean | `src/core/normalise` | One shape for every record. Dates and stated units converted, originals kept |
| 3. Check | `src/core/validate` | Finds repeats, revisions, odd dates and doubtful figures. Never edits them |
| 4. Calculate | `src/core/finance` | Changes, margins and a label for each comparable year |
| 5. Tell | `src/core/story` | Chapters, sentences, summary and the record list |
| 6. Show | `src/ui` | React components. Displays a finished `CompanyStory` |

`src/core` never imports React or `src/ui`, and a lint rule enforces it. The design can change without touching a calculation. Thresholds are together in `src/core/finance/rules.ts`.

## Rules the page follows

- Figures are shown as filed. Only a later filing that plainly says it is a revision can replace one.
- If filings for a year disagree and nothing settles it, the page shows every version, flags the conflict and uses none of them for the trend.
- Profit, loss and break-even are decided in one place, `src/core/finance/outcome.ts`.
- A year without accounts is a gap in the records, not a bad year. It gets no label and sits between chapters.
- A year with a doubtful figure is treated the same way, and is never used in a comparison.
- Chapter headings state what the figures show. Labels such as `setback` and `recovery` exist only inside the code, to group years.
- When some years are left out, the summary says how many and why.
- Explanations can be folded away, but a warning can't. Every doubtful or missing year is marked with nothing opened.
- When the first accounts may cover less than a full year, every comparison that starts from them says so.
- Growth or a fall means a change of 10% or more. A new loss is a setback. Recovery means no loss and sales above the earlier high.
- No heading suggests an unbroken trend across a year that was left out.
- With fewer than two comparable years, the page lists the facts and describes no trend.
- Sentences come from fixed rules. No AI runs in the page, and an opened file never leaves the device.

## Reported, or suitable for comparison

Two questions are kept apart:

- **What was reported?** Every figure is shown as filed, whatever we think of it.
- **What can we conclude?** Only figures suitable for comparison are used for headings, growth, counts and "highest" claims.

| Status of a year | When | Shown | Compared |
|---|---|---|---|
| `comparable` | No check raised a doubt. Nobody has verified the figures | Yes | Yes |
| `flagged` | A figure is far out of line, unreadable or disputed | Yes, with the reason | No |
| `missing` | This file has no accounts for the year | As a gap | No |

A replaced filing is never compared. It stays in the list of records.

"Highest reported sales" appears only when no other reported figure still in force is higher (`src/core/finance/highest.ts`). Otherwise the claim is limited to the years compared, and the higher figure is named beside it.

A year is flagged as far out of line when:

- it is about 7 times above or below both neighbouring years, or
- it is the first or last year, it jumps 7 times or more, and at least three other years never moved by more than 2 times, or
- it is the first or last year, it jumps 30 times or more, and a different unit would explain it.

Fast growth, and a rise or fall that lasts, are not flagged. A small first year is flagged only by the last rule. Large changes that aren't flagged get a neutral note.

## Limits

- A first or last year has only one neighbour, so a genuine sudden change there can be flagged until another year is filed. The page says it may be real.
- Two wrong years in a row can look like a lasting change and won't be flagged.
- Loans have no ID in this format. They are paired by bank and amount, and the page says the match isn't proven.

- Files up to 5 MB and 5,000 records.
- Events are placed by filing date, because the format has no separate event date.
- Slash dates are read day first, as is usual in India.
- Financial years are assumed to run from April to March.

The made-up companies in `src/data/samples` cover growth, very fast growth, decline, one figure far out of line, a revised highest figure, very little data, a 40-year history, messy records and an empty file.

## Reading the chart

Sales and profit are drawn on separate scales, because profit would otherwise be too small to see. The label above the profit chart says how far it is zoomed in, and that number is calculated from the file. Wide screens also show rupee marks for both.
