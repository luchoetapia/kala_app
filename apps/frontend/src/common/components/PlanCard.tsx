import type { ReactNode } from 'react'
import { formatMoney } from '../helpers/format.ts'
import type { Plan } from '../plans.ts'
import { Card } from './Card.tsx'

type Props = {
  plan: Plan
  surface: 'white' | 'outline' | 'ink'
  /** Lo que se ofrece en lugar del precio, que pasa a la línea de abajo. */
  offer?: string
  /** El botón. */
  children: ReactNode
}

export function PlanCard({ plan: { name, price, description, includes }, surface, offer, children }: Props) {
  return (
    <Card surface={surface} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h3 className="text-[26px] leading-tight font-semibold tracking-[-0.02em]">{name}</h3>
        <p className="text-[17px] leading-snug text-muted lg:min-h-12">{description}</p>
      </div>
      <p className="text-[17px] text-muted">
        <strong className="text-[44px] leading-none font-bold tracking-[-0.03em] text-brand tabular-nums">
          {offer ?? formatMoney(price)}
        </strong>{' '}
        {offer ? <span className="mt-2 block">Después, {formatMoney(price)} por mes</span> : 'por mes'}
      </p>
      <ul className="flex-1 divide-y divide-divider border-t border-divider text-[17px] leading-snug">
        {includes.map((item) => (
          <li key={item} className="py-[11px]">
            {item}
          </li>
        ))}
      </ul>
      {children}
    </Card>
  )
}
