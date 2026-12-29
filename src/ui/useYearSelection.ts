import { useCallback, useEffect, useRef, useState } from 'react'

const anchor = (year: string) => document.getElementById(`year-${year}`)

/** Moves the keyboard to a year's own row, so the next Tab continues from there. */
function focusYear(year: string) {
  const el = anchor(year)
  const row = el?.querySelector<HTMLElement>('.year-row') ?? el
  row?.focus({ preventScroll: true })
}

/**
 * One selected year shared by the chart and the timeline.
 * Scrolling the story moves it. Choosing a year scrolls the story there and opens its filings.
 */
export function useYearSelection(years: string[]) {
  const [active, setActive] = useState<string | null>(null)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const [target, setTarget] = useState<{ year: string; focusOnly?: boolean } | null>(null)
  const heldUntil = useRef(0)

  const choose = useCallback((year: string) => {
    setActive(year)
    setOpened((was) => new Set(was).add(year))
    setTarget({ year })
  }, [])

  const toggle = useCallback((year: string) => {
    setActive(year)
    setOpened((was) => {
      const next = new Set(was)
      if (!next.delete(year)) next.add(year)
      return next
    })
  }, [])

  const setAll = useCallback((open: boolean) => setOpened(new Set(open ? years : [])), [years])

  /** For a button that disappears once pressed: the keyboard moves on to what it revealed. */
  const focusOn = useCallback((year: string) => setTarget({ year, focusOnly: true }), [])

  // Runs after render, so a year inside a collapsed section exists by the time we scroll to it.
  useEffect(() => {
    if (!target) return
    focusYear(target.year)
    if (target.focusOnly) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    heldUntil.current = Date.now() + (still ? 150 : 1100)
    anchor(target.year)?.scrollIntoView?.({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  }, [target])

  useEffect(() => {
    let frame = 0
    const follow = () => {
      frame = 0
      if (Date.now() < heldUntil.current) return
      const line = window.innerHeight * 0.4
      let current: string | null = null
      for (const year of years) {
        const el = anchor(year)
        if (!el) continue
        if (el.getBoundingClientRect().top > line) break
        current = year
      }
      setActive(current)
    }
    const onScroll = () => { frame ||= requestAnimationFrame(follow) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [years])

  return { active, opened, choose, toggle, setAll, focusOn }
}
