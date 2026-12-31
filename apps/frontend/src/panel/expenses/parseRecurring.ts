import { recurringExpenseSchema } from '@kala_app/shared'
import { parseMoney } from '../../common/helpers/format.ts'

/** Valida un gasto fijo. En el formulario, el monto estimado es el campo `amount`. */
export function parseRecurring(fields: Record<string, string>, categoryId: string, isActive: boolean) {
  const { data, error } = recurringExpenseSchema.safeParse({
    categoryId,
    description: fields.description,
    estimatedAmount: parseMoney(fields.amount),
    dayOfMonth: Number(fields.dayOfMonth),
    isActive,
  })
  const issues = error?.issues.map(({ path }) => ({ path: path[0] === 'estimatedAmount' ? ['amount'] : path })) ?? []
  return { data, issues }
}
