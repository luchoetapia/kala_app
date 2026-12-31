import { type ExpenseCategoryView, type ExpenseView, monthOf, nextMonth, type RecurringExpenseView, upcomingExpenses } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { addMonths, formatDay } from '../../common/helpers/calendar.ts'
import { formatMoney } from '../../common/helpers/format.ts'
import { EmptyState } from '../components/EmptyState.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { PurchaseForm } from '../stock/PurchaseForm.tsx'
import { VoidPurchase } from '../stock/VoidPurchase.tsx'
import { useToday } from '../useNow.ts'
import { usePanel } from '../usePanel.ts'
import { CategoriesModal } from './CategoriesModal.tsx'
import { CategoryFilter } from './CategoryFilter.tsx'
import { CategoryForm } from './CategoryForm.tsx'
import { ExpenseDetail } from './ExpenseDetail.tsx'
import { ExpenseForm } from './ExpenseForm.tsx'
import { summarize } from './expenseLabels.ts'
import { ExpenseList } from './ExpenseList.tsx'
import { PayExpenseForm } from './PayExpenseForm.tsx'
import { RecurringExpenseForm } from './RecurringExpenseForm.tsx'
import { RecurringExpensesModal } from './RecurringExpensesModal.tsx'
import { useExpenses, useRecurringExpenses } from './useExpenses.ts'

type Open =
  | { view: 'detail' | 'pay' | 'edit'; expense: ExpenseView }
  | { view: 'new' | 'recurring' | 'categories' | 'purchase' }
  | { view: 'voidPurchase'; expense: ExpenseView }
  | { view: 'recurringForm'; recurring?: RecurringExpenseView }
  | { view: 'categoryForm'; category?: ExpenseCategoryView }

export function ExpensesPage() {
  const { business } = usePanel()
  const today = useToday()
  const currentMonth = monthOf(today)
  const [month, setMonth] = useState(currentMonth)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [open, setOpen] = useState<Open | null>(null)
  // El mes que viene es el último que se puede ver, y solo con los gastos fijos: se pagan cuando llega.
  const isUpcoming = month > currentMonth
  const expenses = useExpenses(isUpcoming ? currentMonth : month)
  const recurring = useRecurringExpenses()
  const { isError, refetch } = isUpcoming ? recurring : expenses
  const isPlaceholderData = !isUpcoming && expenses.isPlaceholderData
  const data = isUpcoming ? recurring.data && upcomingExpenses(recurring.data, month) : expenses.data

  const { paid, pending, byCategory } = summarize(data ?? [])
  // La elegida puede no tener gastos en otro mes.
  const filter = byCategory.some(({ id }) => id === categoryId) ? categoryId : null
  const shown = data?.filter(({ category }) => !filter || category.id === filter) ?? []
  const toPay = shown.filter(({ status }) => status === 'pending')
  const done = shown.filter(({ status }) => status === 'paid')

  const monthName = formatDay(`${month}-01`, 'monthYear')
  const move = (months: number) => setMonth(monthOf(addMonths(`${month}-01`, months)))
  const close = () => setOpen(null)
  // Lo recién cargado puede ser de otro mes.
  const showMonth = (saved: string) => {
    setMonth(saved)
    close()
  }

  return (
    <div className="flex max-w-[1200px] flex-col gap-7">
      <title>{`Gastos · ${business.name}`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading as="h1" size="md">
          Gastos
        </Heading>
        <div className="flex flex-wrap gap-3 max-sm:w-full">
          <Button variant="subtle" onClick={() => setOpen({ view: 'recurring' })} className="max-sm:flex-1">
            Gastos fijos
          </Button>
          <Button variant="subtle" onClick={() => setOpen({ view: 'purchase' })} className="max-sm:flex-1">
            Cargar compra
          </Button>
          <Button onClick={() => setOpen({ view: 'new' })} className="max-sm:w-full">
            Nuevo gasto
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="-ml-2.5 flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => move(-1)}>
            <Icon name="chevronLeft" className="size-5.5" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Mes siguiente" disabled={month >= nextMonth(currentMonth)} onClick={() => move(1)}>
            <Icon name="chevronRight" className="size-5.5" />
          </Button>
          <div aria-live="polite" className="pl-1">
            <Heading as="h2" size="sm" className="first-letter:uppercase">
              {monthName}
            </Heading>
          </div>
          {month !== currentMonth && (
            <Button variant="subtle" size="sm" onClick={() => setMonth(currentMonth)} className="ml-2">
              Este mes
            </Button>
          )}
        </div>
        {!!data?.length && (
          <dl className="flex flex-wrap gap-x-8 gap-y-1 text-lg">
            {(isUpcoming
              ? [['Estimado', pending]]
              : [
                  ['Pagado', paid],
                  ['Pendiente', pending],
                ]
            ).map(([label, amount]) => (
              <div key={label} className="flex gap-2.5">
                <dt className="text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums">{formatMoney(amount as number)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {!data && <LoadState failed={isError} message="No pudimos cargar tus gastos." onRetry={refetch} />}

      {data?.length === 0 && isUpcoming && (
        <EmptyState
          title={`No hay gastos fijos para ${monthName}`}
          text="Acá vas a ver lo que se repite todos los meses, como el alquiler o la luz."
        >
          <Button onClick={() => setOpen({ view: 'recurringForm' })}>Agregar gasto fijo</Button>
        </EmptyState>
      )}

      {data?.length === 0 && !isUpcoming && (
        <EmptyState
          title={`No hay gastos en ${monthName}`}
          text="Cargá el alquiler, la luz o lo que pagues para sostener el negocio. Lo que se repite todos los meses se carga una sola vez."
        >
          <Button onClick={() => setOpen({ view: 'new' })}>Cargar un gasto</Button>
        </EmptyState>
      )}

      {!!data?.length && (
        <div
          aria-busy={isPlaceholderData}
          className={`grid items-start gap-x-12 gap-y-8 transition-opacity lg:grid-cols-[minmax(0,1fr)_270px] ${isPlaceholderData ? 'opacity-50' : ''}`}
        >
          <div className="flex min-w-0 flex-col gap-8">
            {isUpcoming && (
              <ExpenseList
                title="Gastos fijos"
                help="Los vas a poder pagar cuando empiece el mes."
                expenses={toPay}
                onOpen={({ id }) => setOpen({ view: 'recurringForm', recurring: recurring.data?.find((each) => each.id === id) })}
              />
            )}
            {!isUpcoming && toPay.length > 0 && (
              <ExpenseList
                title="Para pagar"
                expenses={toPay}
                onOpen={(expense) => setOpen({ view: 'detail', expense })}
                onPay={(expense) => setOpen({ view: 'pay', expense })}
              />
            )}
            {done.length > 0 && (
              <ExpenseList title="Pagados" expenses={done} onOpen={(expense) => setOpen({ view: 'detail', expense })} />
            )}
          </div>
          <CategoryFilter
            categories={byCategory}
            value={filter}
            onChange={setCategoryId}
            help={isUpcoming ? 'Tocá una para filtrar.' : 'Pagado y pendiente. Tocá una para filtrar.'}
            onEdit={() => setOpen({ view: 'categories' })}
          />
        </div>
      )}

      {(open?.view === 'new' || open?.view === 'edit') && (
        <ExpenseForm
          expense={open.view === 'edit' ? open.expense : undefined}
          onClose={close}
          onPurchase={() => setOpen({ view: 'purchase' })}
          onSaved={showMonth}
        />
      )}
      {open?.view === 'purchase' && (
        <PurchaseForm onClose={close} onDone={(expense) => (expense ? showMonth(monthOf(expense.paidOn ?? today)) : close())} />
      )}
      {open?.view === 'voidPurchase' && (
        <VoidPurchase expense={open.expense} onClose={close} onBack={() => setOpen({ view: 'detail', expense: open.expense })} />
      )}
      {open?.view === 'recurring' && (
        <RecurringExpensesModal onClose={close} onEdit={(recurring) => setOpen({ view: 'recurringForm', recurring })} />
      )}
      {open?.view === 'recurringForm' && (
        <RecurringExpenseForm recurring={open.recurring} onClose={close} onBack={() => setOpen({ view: 'recurring' })} />
      )}
      {open?.view === 'categories' && (
        <CategoriesModal onClose={close} onEdit={(category) => setOpen({ view: 'categoryForm', category })} />
      )}
      {open?.view === 'categoryForm' && (
        <CategoryForm category={open.category} onClose={close} onBack={() => setOpen({ view: 'categories' })} />
      )}
      {open?.view === 'pay' && <PayExpenseForm expense={open.expense} onClose={close} />}
      {open?.view === 'detail' && (
        <ExpenseDetail
          expense={open.expense}
          onClose={close}
          onEdit={() => setOpen({ view: 'edit', expense: open.expense })}
          onPay={() => setOpen({ view: 'pay', expense: open.expense })}
          onVoidPurchase={() => setOpen({ view: 'voidPurchase', expense: open.expense })}
        />
      )}
    </div>
  )
}
