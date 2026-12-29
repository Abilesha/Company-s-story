export const Original = ({ value }: { value: unknown }) => (
  <details className="original">
    <summary>Original record</summary>
    <pre>{typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</pre>
  </details>
)
