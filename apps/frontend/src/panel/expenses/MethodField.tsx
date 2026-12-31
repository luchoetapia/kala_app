import { PAYMENT_METHODS, type PaymentMethod } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { METHOD_LABELS } from './expenseLabels.ts'

type Props = { value: PaymentMethod; onChange: (method: PaymentMethod) => void }

export function MethodField({ value, onChange }: Props) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">¿Cómo pagaste?</legend>
      <div className="flex flex-wrap gap-2">
        {PAYMENT_METHODS.map((method) => (
          <Button
            key={method}
            variant={method === value ? 'selected' : 'subtle'}
            size="sm"
            aria-pressed={method === value}
            onClick={() => onChange(method)}
          >
            {METHOD_LABELS[method]}
          </Button>
        ))}
      </div>
    </fieldset>
  )
}
