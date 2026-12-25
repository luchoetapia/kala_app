/** Los datos de una ficha, uno por renglón. */
export function FactList({ facts }: { facts: string[][] }) {
  return (
    <dl>
      {facts.map(([label, value]) => (
        <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-5 border-t border-divider py-3.5">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right text-lg font-semibold wrap-anywhere tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
