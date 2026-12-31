import type { ExpenseView } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { formatMoney } from '../../common/helpers/format.ts'
import { useToday } from '../useNow.ts'
import { expenseLine, isOverdue } from './expenseLabels.ts'

type Props = {
  title: string
  help?: string
  expenses: ExpenseView[]
  onOpen: (expense: ExpenseView) => void
  /** Sin esto no se muestra el botón. */
  onPay?: (expense: ExpenseView) => void
}

export function ExpenseList({ title, help, expenses, onOpen, onPay }: Props) {
  const today = useToday()

  return (
    <section className="flex flex-col gap-2">
      <Heading as="h3" size="sm">
        {title}
      </Heading>
      {help && <p className="text-gray">{help}</p>}
      <ul className="border-b border-divider">
        {expenses.map((expense) => (
          <li key={expense.id} className="relative flex min-h-18 items-center gap-3 border-t border-divider py-3 sm:gap-4">
            <div className="min-w-0 flex-1">
              {/* Toda la fila abre la ficha. */}
              <button
                type="button"
                onClick={() => onOpen(expense)}
                className="cursor-pointer text-left text-[17px] font-semibold wrap-anywhere after:absolute after:inset-0 hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand-edge"
              >
                {expense.description}
              </button>
              <p className={isOverdue(expense, today) ? 'text-danger' : 'text-gray'}>{expenseLine(expense, today)}</p>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-[17px] font-semibold">{formatMoney(expense.amount)}</p>
              {expense.isEstimated && <p className="text-gray">estimado</p>}
            </div>
            {onPay && (
              <Button
                variant="subtle"
                size="sm"
                aria-label={`Pagar ${expense.description}`}
                onClick={() => onPay(expense)}
                className="relative z-1"
              >
                Pagar
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
