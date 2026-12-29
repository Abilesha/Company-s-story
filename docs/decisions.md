# Decision log

How the direction of this project was set. "Owner" is the person who directed the AI.

| # | First suggestion from the AI | What the owner decided or challenged | Result |
|---|---|---|---|
| 1 | Convert the 2023-24 sales from ₹8.91 lakh to crore, with a note | Don't change financial information without evidence. The fall could be real | Shown exactly as filed, marked for checking, left out of every comparison |
| 2 | Say costs rose in the loss year | Do we have enough information to say that? | We don't. The page says sales fell, a loss was made, and the filings don't say why |
| 3 | 20 records in the file | Asked for a recount | 19. One repeat, one replaced by a revision, 17 used, 3 of those flagged |
| 4 | Four chapters | Every year must still be told | Chapters are headings and each year has its own entry |
| 5 | Four fixed chapters | It must work for any company, not only a comeback | Chapters come from labels calculated for each year |
| 6 | Missing years sit inside the current chapter | A missing year inside "Setback" would look like a bad year | Missing years always stand between chapters, with their own look and wording |
| 7 | A plan to check that all records are accounted for | Has it actually been run? | It hadn't. It now exists as `npm run audit` and as a test |
| 8 | Any stack | React, TypeScript and Vite, with calculations separate from the UI | Built that way, with a lint rule guarding the boundary |
| 9 | Any note containing "revis" meant a revision, and without one the later filing was used | A "Not revised" filing was treated as a revision. If we can't tell which is correct, show both and flag it | Only a plain statement of revision replaces a filing. Otherwise both versions show, and neither feeds the trend |
| 10 | The summary counted any year without a loss as a profit | Two years of ₹0 profit were called profitable. Why do two parts of the page disagree? | One shared rule for profit, loss and break-even |
| 11 | "What it does" near the top of the page | It says nothing useful for this company and pushes the trend down on a phone | Moved to company details. On a phone a compact chart now sits right under the headline |
| 12 | "Recovery continues" for 2024-25 | The year before is unconfirmed, so we don't know the recovery was unbroken | "Highest confirmed sales so far", only when the figures support it. "Continues" is gone for every company. Reworded again in 15 and 16 |
| 13 | A note under the chart said sales and profit use different scales | The note is easy to miss, and a tall profit bar suggests a bigger profit than about ₹9 in every ₹100 | Each chart is labelled where it is drawn, with how far profit is zoomed in. Desktop has a rupee scale for profit and loss. Short years are explained |
| 14 | "A loan is repaid before it is registered", with a guess at the date from filing numbers | Is there a loan ID, or only the same bank and amount? Don't guess the date | There is no ID. The heading is "Loan dates need checking", both filings are shown, and the filing-number rule is gone |
| 15 | "Confirmed sales" | What exactly have we confirmed? | Nothing was verified, so the word is gone. Years are "comparable", "flagged" or "missing" |
| 16 | Compare every reported figure to find the highest | A suspicious ₹100 crore, or a figure that was later revised, would then become the "highest" | Only comparable figures in force can be the highest. If a flagged or disputed figure is higher, the claim is limited and names it |
| 17 | Keep "Setback" and "Recovery" as chapter names | They are interpretations, like the headline was. Use what happened | Headings such as "Sales fell 8% and a loss was reported" |
| 18 | "2 of the 7 years" with no context | Why 7, when the history covers 9? | The summary names each year left out and the reason |
| 19 | "Sales grew between 2016-17 and 2018-19, with a profit reported every year" | Growth was measured from 2016-17, but profit was checked only from 2017-18, so the 2016-17 loss was skipped | Profit is now read for every year the sentence names, including the starting year and one that broke even |
| 20 | "Less than 10% each year" beside "Sales rose 10%" | The change was 9.7%, rounded up | A change under 10% that would round up to it keeps a decimal. The calculation is the same |
| 21 | Everything open on the page | Would an owner get the point in a minute? V6 took 12 phone screens and explained the loans three times | Three figures, one row per year, explanations on request. Every warning stays visible with nothing opened |
| 22 | "After a reported loss in 2019-20, sales rose to the highest reported so far" as the heading | Too long on a phone | "Highest reported sales so far, after a loss in 2019-20". The longer sentence opens the paragraph below it |
| 23 | "About 61 times as much" | The first accounts may cover less than a full year, and the reader may never open that note | The caution now sits beside every comparison that starts from such a year, for any company |
| 24 | "See why" jumps to the year | It takes the reader far down the page | A short reason opens in the warning box. Going to the year is a separate link, and keyboard focus goes with it |

Testing 16 showed that the old rule missed the owner's ₹100 crore example unless both neighbouring years were ₹10 crore or less. The rule was rewritten and tested on both odd figures and genuine growth.

Tests for 9 and 10 (`tests/reported.test.tsx`) were written first and seen to fail, then the code was fixed. The same goes for 19 and 20 (`tests/sameYears.test.ts`). Tests for 21 to 24 are in `tests/shorter.test.tsx`.

## Choices made while building

- **Doubtful years follow decision 6 as well.** Leaving 2023-24 inside "Recovery" would imply a verdict the data can't support.
- **Chart and story stay side by side on a laptop.** Choosing a year moves the story, and scrolling the story moves the chart.
- **On a phone, a strip of small bars stays at the top** and takes over from the chart while reading.
- **Loan dates.** An early version pointed to the filing numbers as a clue to the real repayment date. The owner rejected that as guessing (see 14), so only the filed dates are shown.
- **The business activity isn't stated as fact.** Only the company's name hints at it.

## Problems found by testing

- A file with 5,000 records took more than five seconds because of a repeated sort. It is now sorted once.
- The chart was taller than short laptop screens, so it now adapts to the window height.
- Years such as 2019-20 broke across two lines in headings. They no longer do.
