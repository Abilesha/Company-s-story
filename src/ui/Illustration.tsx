import type { ReactNode } from 'react'
import type { SegmentKind } from '../core'

/** One small drawing per kind of chapter, so it suits any company. Decorative only. */
const DRAWINGS: Record<SegmentKind, ReactNode> = {
  start: <><path className="i-fill" d="M22 74V40l26-16 26 16v34z" /><path d="M16 44l32-20 32 20M22 40v34h52V40" /><path className="i-solid" d="M41 74V54h14v20z" /><path d="M10 74h84M84 74V52M84 58c0-8 5-11 11-11 0 7-4 11-11 11zM84 66c0-7-5-9-10-9 0 6 4 9 10 9z" /></>,
  growth: <><path className="i-fill" d="M12 74V60h20V46h20V32h20V18h20v56z" /><path d="M8 74h88M12 74V60h20V46h20V32h20V18h20v56" /><path className="i-solid" d="M42 44a5 5 0 110-10 5 5 0 010 10z" /><path d="M22 40L52 14M52 14h-12M52 14v12" /></>,
  steady: <><path className="i-fill" d="M12 74V44h76v30z" /><path d="M8 74h88M12 74V44h76v30M31 74V44M50 74V44M69 74V44M14 28h72" /><circle className="i-solid" cx="50" cy="28" r="6" /></>,
  setback: <><path className="i-fill" d="M10 74V30h22l12 26h12l14-14h22v32z" /><path d="M6 74h92M10 30h22l12 26h12l14-14h22" /><path className="i-warn" d="M50 48a6 6 0 110-12 6 6 0 010 12z" /><path className="i-warnline" d="M50 12v14M44 20l6 7 6-7" /></>,
  rebuilding: <><path className="i-fill" d="M20 74V56h60v18z" /><path d="M8 74h88M20 74V56h60v18M50 74V56M35 56V40h30v16" /><path className="i-solid" d="M58 32V18h22v14z" /><path d="M69 18V8" /></>,
  recovery: <><path className="i-fill" d="M8 42c12 0 16 22 30 22 18 0 22-40 52-44v54H8z" /><path d="M6 74h90M8 42c12 0 16 22 30 22 18 0 22-40 52-44" /><path d="M80 14l11 5-7 10" /><circle className="i-solid" cx="38" cy="64" r="5" /></>,
  missing: <><path className="i-blank" d="M14 26h26l7 8h39v40H14z" strokeDasharray="5 5" /><path className="i-blankline" d="M8 74h88M38 54h24" /></>,
  flagged: <><path className="i-fill" d="M20 12h36l12 12v50H20z" /><path d="M20 12h36l12 12v50H20zM56 12v12h12M30 34h22M30 44h14" /><circle className="i-lens" cx="66" cy="54" r="13" /><path d="M75 64l12 12" /></>,
  timeline: <><path className="i-fill" d="M22 14h50v60H22z" /><path d="M22 14h50v60H22zM32 28h30M32 40h30M32 52h18" /><circle className="i-solid" cx="72" cy="66" r="7" /></>,
}

export const Illustration = ({ kind }: { kind: SegmentKind }) => (
  <svg className="illustration" viewBox="0 0 104 82" aria-hidden="true">{DRAWINGS[kind]}</svg>
)
