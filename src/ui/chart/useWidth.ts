import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

export function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => { if (entry && entry.contentRect.width > 0) setWidth(entry.contentRect.width) })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

const onResize = (done: () => void) => {
  window.addEventListener('resize', done)
  return () => window.removeEventListener('resize', done)
}

/** On phones the chart scrolls with the page, so it keeps its full height there. */
export const useViewportHeight = () =>
  useSyncExternalStore(onResize, () => (window.innerWidth > 1000 ? window.innerHeight : Infinity))
