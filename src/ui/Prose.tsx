/** Plain text in which a year such as 2019-20 never breaks across two lines. */
export const Prose = ({ children }: { children: string }) =>
  children.split(/(\b\d{4}-\d{2}\b)/).map((part, i) => (i % 2 ? <span key={i} className="nowrap">{part}</span> : part))
