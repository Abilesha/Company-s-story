import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { CompanyStory, StoryYear } from '../../core'
import { moneyShort } from '../../core/format'
import { figureSets, isLoss, setDigits, yearInWords } from '../figures'
import { Readout } from './Readout'
import { barHeight, enlargement, enlargementWords, layoutColumns, profitScale, ticks, type Column } from './scale'
import { useViewportHeight, useWidth } from './useWidth'

interface Props { story: CompanyStory; active: string | null; onChoose: (year: string) => void }

/** Heights in pixels. Narrow screens get a compact chart, so the trend fits on the first screen. */
const FULL = { STRIP: 34, LABEL_ROOM: 24, SALES: 226, BETWEEN: 44, PROFIT: 92, FOOT: 26 }
const COMPACT = { STRIP: 30, LABEL_ROOM: 20, SALES: 104, BETWEEN: 22, PROFIT: 46, FOOT: 24 }
/** Everything in the panel except the sales bars, used to fit it to short laptop screens. */
const REST = 470
/** Columns narrower than this show ’25 in place of 2024-25. */
const WIDE_YEAR = 56
const shortYear = (y: StoryYear) => `’${y.year.label.slice(-2)}`

const roundedTop = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}
const roundedBottom = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, h, w / 2)
  return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`
}

export function YearChart({ story, active, onChoose }: Props) {
  const [box, boxWidth] = useWidth<HTMLDivElement>(640)
  const viewport = useViewportHeight()
  const size = boxWidth < 520 ? COMPACT : FULL
  const { STRIP, LABEL_ROOM, BETWEEN, PROFIT, FOOT } = size
  const SALES = size === COMPACT ? COMPACT.SALES : Math.max(120, Math.min(FULL.SALES, viewport - REST))
  const BASE = STRIP + LABEL_ROOM + SALES
  const HEIGHT = BASE + BETWEEN + PROFIT + FOOT
  const scroller = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState<{ year: string; during: string | null } | null>(null)
  const [asTable, setAsTable] = useState(false)

  const axis = boxWidth >= 520 ? 58 : 0
  const { columns, width } = useMemo(() => layoutColumns(story.years, boxWidth - axis, 34), [story.years, boxWidth, axis])
  const at = (label: string | null) => columns.find((c) => c.years.some((y) => y.year.label === label))
  // A hover only counts until the selection moves, so a resting mouse can't freeze the figures.
  const hoveredYear = hovered && hovered.during === active ? hovered.year : null
  const shown = hoveredYear ?? active ?? story.latest?.year.label ?? story.years.at(-1)?.year.label ?? null
  const shownYear = story.years.find((y) => y.year.label === shown)
  const selectedKey = at(shown)?.key

  // Long histories scroll sideways inside the chart, starting at the latest year.
  const focusColumn = at(active) ?? columns.at(-1)
  useEffect(() => {
    if (scroller.current && focusColumn) scroller.current.scrollLeft = focusColumn.x + focusColumn.width / 2 - scroller.current.clientWidth / 2
  }, [focusColumn])

  const sets = story.years.flatMap(figureSets)
  const topSales = Math.max(0, ...sets.map((s) => s.revenue ?? 0))
  const salesTicks = ticks(topSales)
  // A little headroom keeps the tallest bar's figure clear of the "Sales" label.
  const salesMax = Math.max(salesTicks.at(-1)!, topSales * 1.12)
  const up = Math.max(0, ...sets.map((s) => s.profit ?? 0))
  const down = Math.max(0, ...sets.map((s) => -(s.profit ?? 0)))
  const { range, ticks: profitTicks, up: profitTop } = profitScale(up, down, PROFIT)
  // Room for a loss is kept only when there is one.
  const zero = BASE + BETWEEN + PROFIT * (profitTop / range)
  const profitY = (t: number) => zero - (t / range) * PROFIT
  const hasProfit = sets.some((s) => s.profit !== null)
  const shortYears = (columns[0]?.width ?? 0) < WIDE_YEAR

  const onKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!move) return
    const buttons = [...e.currentTarget.querySelectorAll('button')]
    const next = buttons[buttons.indexOf(document.activeElement as HTMLButtonElement) + move]
    if (next) { e.preventDefault(); next.focus() }
  }

  return (
    <section className="chart" aria-label="Sales and profit by year">
      {shownYear && <Readout year={shownYear} />}
      <div className="chart-tools">
        <p>{asTable ? 'All figures, by year' : 'Choose a year for its story'}</p>
        <button type="button" className="link" onClick={() => setAsTable(!asTable)}>{asTable ? 'Show chart' : 'Show as table'}</button>
      </div>
      {asTable ? <FiguresTable years={story.years} /> : (
        <div className="plot" ref={box}>
          {axis > 0 && (
            <svg className="axis" width={axis} height={HEIGHT} aria-hidden="true">
              {salesTicks.map((t) => <text key={t} x={axis - 8} y={BASE - (t / salesMax || 0) * SALES + 4} textAnchor="end">{t === 0 ? '0' : moneyShort(t)}</text>)}
              {profitTicks.map((t) => <text key={`p${t}`} x={axis - 8} y={profitY(t) + 4} textAnchor="end">{t === 0 ? '0' : moneyShort(t)}</text>)}
            </svg>
          )}
          <p className="plot-label" style={{ left: axis, top: STRIP + LABEL_ROOM - 20 }}><strong>Sales</strong></p>
          {hasProfit && <p className="plot-label" style={{ left: axis, top: BASE + (BETWEEN - 18) / 2 + 1 }}>
            <strong>{down > 0 ? 'Profit and loss' : 'Profit'}</strong>, {enlargementWords(enlargement(salesMax, SALES, range, PROFIT))}
          </p>}
          <div className="plot-scroll" ref={scroller}>
            <div className="plot-inner" style={{ width, height: HEIGHT }} onKeyDown={onKeys} onPointerLeave={() => setHovered(null)}>
              <svg width={width} height={HEIGHT} aria-hidden="true">
                <defs>
                  <pattern id="hatch" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                    <line x1="0" y1="0" x2="0" y2="7" className="hatch-line" />
                  </pattern>
                </defs>
                {columns.filter((c) => c.key === selectedKey).map((c) => <rect key={c.key} className="col-active" x={c.x} y={STRIP - 4} width={c.width} height={HEIGHT - STRIP + 4} rx="6" />)}
                {salesTicks.map((t) => <line key={t} className={t === 0 ? 'base' : 'grid'} x1="0" x2={width} y1={BASE - (t / salesMax || 0) * SALES} y2={BASE - (t / salesMax || 0) * SALES} />)}
                {profitTicks.map((t) => (t === 0 || axis > 0) && <line key={`p${t}`} className={t === 0 ? 'base' : 'grid'} x1="0" x2={width} y1={profitY(t)} y2={profitY(t)} />)}
                <ChapterStrip story={story} columns={columns} />
                {columns.map((c) => <Marks key={c.key} column={c} width={width} size={{ ...size, SALES, BASE, HEIGHT }} salesMax={salesMax} range={range} zero={zero}
                  labelled={c.key === selectedKey || (c.width >= WIDE_YEAR && (c === columns[0] || c === columns.at(-1) || c.years[0]!.status === 'flagged'))}
                  selected={c.key === selectedKey} />)}
              </svg>
              {columns.map((c) => {
                const y = c.years[0]!
                return (
                  <button key={c.key} type="button" className="hit" style={{ left: c.x, width: c.width }}
                    aria-label={c.years.length > 1 ? `${y.year.label} to ${c.years.at(-1)!.year.label}: no accounts in this file` : yearInWords(y)}
                    aria-pressed={c.years.some((v) => v.year.label === active)}
                    onClick={() => onChoose(y.year.label)}
                    onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovered({ year: y.year.label, during: active }) }}
                    onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setHovered({ year: y.year.label, during: active }) }}
                    onBlur={() => setHovered(null)} />
                )
              })}
            </div>
          </div>
        </div>
      )}
      {!asTable && <Key years={story.years} shortYears={shortYears} />}
    </section>
  )
}

function ChapterStrip({ story, columns }: { story: CompanyStory; columns: Column[] }) {
  return story.segments.map((s) => {
    const own = columns.filter((c) => c.years.some((y) => s.years.includes(y)))
    if (own.length === 0) return null
    const x = own[0]!.x + 3
    const w = own.at(-1)!.x + own.at(-1)!.width - 3 - x
    const fits = w >= s.shortTitle.length * 6.9
    return (
      <g key={s.id} className={`strip strip-${s.kind}`}>
        <line x1={x} x2={x + w} y1="22" y2="22" />
        {fits && <text x={x + w / 2} y="13" textAnchor="middle">{s.shortTitle}</text>}
      </g>
    )
  })
}

interface MarksProps { column: Column; width: number; size: typeof FULL & { BASE: number; HEIGHT: number }; salesMax: number; range: number; zero: number; labelled: boolean; selected: boolean }

function Marks({ column, width, size, salesMax, range, zero, labelled, selected }: MarksProps) {
  const { STRIP, LABEL_ROOM, SALES, PROFIT, FOOT, BASE, HEIGHT } = size
  const y = column.years[0]!
  const mid = column.x + column.width / 2
  const w = Math.min(34, column.width * 0.56)
  const x = mid - w / 2
  const top = STRIP + LABEL_ROOM
  const foot = column.years.length > 1 ? `${y.year.start} to ${column.years.at(-1)!.year.start + 1}` : column.width >= WIDE_YEAR ? y.year.label : shortYear(y)
  const yearText = <text className={`year ${selected ? 'on' : ''}`} x={mid} y={HEIGHT - 8} textAnchor="middle">{foot}</text>

  if (y.status === 'missing') return (
    <g className="gap">
      <rect x={column.x + 3} y={top} width={column.width - 6} height={HEIGHT - top - FOOT} rx="4" fill="url(#hatch)" />
      <text transform={`translate(${mid + 5} ${top + SALES / 2}) rotate(-90)`} textAnchor="middle">{SALES >= 150 ? 'No accounts on file' : 'No accounts'}</text>
      {yearText}
    </g>
  )

  const unsure = y.status === 'flagged'
  // One bar for most years. When filings disagree, one per version, side by side.
  const sets = figureSets(y)
  const each = (w - 2 * (sets.length - 1)) / sets.length
  const bars = sets.map((s, i) => ({
    x: x + i * (each + 2), loss: isLoss(s.profit),
    sales: s.revenue !== null && s.revenue >= 0 ? barHeight(s.revenue, salesMax, SALES) : 0,
    profit: s.profit === null ? 0 : barHeight(s.profit, range, PROFIT),
  }))
  const tallest = Math.max(...bars.map((b) => b.sales))
  const above = BASE - tallest - (labelled ? 40 : 20)
  // No room above a tall bar, so the mark moves inside it, clear of the figure on top.
  const queryY = above >= top + 12 ? above : BASE - tallest + 16
  // Keep a label that is wider than its column inside the plot.
  const half = y.revenue === null ? 0 : moneyShort(y.revenue).length * 3.9
  const valueX = Math.max(half, Math.min(width - half, mid))
  return (
    <g className={unsure ? 'unsure' : ''}>
      {unsure && <rect className="unsure-box" x={column.x + 3} y={top} width={column.width - 6} height={HEIGHT - top - FOOT} rx="4" />}
      {bars.map((b, i) => (
        <g key={i}>
          {b.sales > 0 && <path className="sales" d={roundedTop(b.x, BASE - b.sales, each, b.sales)} />}
          {b.profit > 0 && <path className={b.loss ? 'loss' : 'profit'} d={b.loss ? roundedBottom(b.x, zero, each, b.profit) : roundedTop(b.x, zero - b.profit, each, b.profit)} />}
        </g>
      ))}
      {unsure && <><circle className="query" cx={mid} cy={queryY} r="10" /><text className="query-mark" x={mid} y={queryY + 4.5} textAnchor="middle">?</text></>}
      {labelled && y.revenue !== null && <text className="value" x={valueX} y={BASE - tallest - 8} textAnchor="middle">{moneyShort(y.revenue)}</text>}
      {yearText}
    </g>
  )
}

function Key({ years, shortYears }: { years: StoryYear[]; shortYears: boolean }) {
  const has = (test: (y: StoryYear) => boolean) => years.some(test)
  return (
    <ul className="key">
      {shortYears && <li className="key-note">{shortYear(years.at(-1)!)} means FY {years.at(-1)!.year.label}</li>}
      <li><i className="k-sales" />Sales</li>
      {has((y) => figureSets(y).some((s) => (s.profit ?? 0) > 0)) && <li><i className="k-profit" />Profit</li>}
      {has((y) => figureSets(y).some((s) => isLoss(s.profit))) && <li><i className="k-loss" />Loss</li>}
      {has((y) => y.status === 'missing') && <li><i className="k-gap" />No accounts</li>}
      {has((y) => y.status === 'flagged') && <li><i className="k-unsure" />Needs checking</li>}
    </ul>
  )
}

function FiguresTable({ years }: { years: StoryYear[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th scope="col">Year</th><th scope="col">Sales</th><th scope="col">Profit or loss</th></tr></thead>
        <tbody>
          {years.map((y) => (
            <tr key={y.year.label}>
              <th scope="row">{y.year.label}</th>
              {y.status === 'missing' ? <td colSpan={2} className="quiet">No accounts on file</td> : <>
                <td>{figureSets(y).map((s, _, all) => (s.revenue === null ? 'Unclear' : moneyShort(s.revenue, setDigits(all, 'revenue')))).join(' or ')}{y.status === 'flagged' && <span className="tag check">Check</span>}</td>
                <td>{figureSets(y).map((s, _, all) => (s.profit === null ? 'Unclear' : moneyShort(s.profit, setDigits(all, 'profit')))).join(' or ')}</td>
              </>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
