import type { ReactNode } from 'react'

/** Los datos de una ficha, uno por renglón. */
export function FactList({ facts }: { facts: ReactNode[][] }) {
  return (
    <dl>
      {facts.map(([label, value], i) => (
        <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-5 border-t border-divider py-3.5">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right text-lg font-semibold wrap-anywhere tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
