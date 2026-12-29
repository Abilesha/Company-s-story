/** Every threshold that shapes the story, in one place. */
export const RULES = {
  /** Sales up by this much or more counts as growth. */
  growth: 0.1,
  /** Sales down by this much or more counts as a setback, even with a profit. */
  fall: 0.1,
  /** A year far above (or far below) BOTH neighbours is flagged: this many times on average... */
  spikeAverage: 7,
  /** ...and at least this many times against each one. */
  spikeEachSide: 5,
  /** The first or last year has one neighbour. It is flagged for a jump this large only if... */
  edgeJump: 7,
  /** ...the company has this many other years, and none of them ever moved by more than... */
  edgeHistory: 3,
  /** ...this many times. A fast-growing company is therefore never flagged for growing. */
  edgeCalm: 2,
  /** Without that history, a first or last year needs a jump this large that another unit explains. */
  scaleOneSide: 30,
  /** "Explains it" means landing within this many times of the neighbour. */
  unitFit: 4,
  /** Accounts filed this many days later than the company's usual are mentioned. */
  lateDays: 45,
  /** Fewer comparable years than this and we do not describe a trend. */
  yearsForTrend: 2,
} as const
