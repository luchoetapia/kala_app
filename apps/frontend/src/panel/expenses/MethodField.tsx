import { PAYMENT_METHODS, type PaymentMethod } from '@kala_app/shared'
import { Choices } from '../../common/components/Choices.tsx'
import { METHOD_LABELS } from './expenseLabels.ts'

type Props = { value: PaymentMethod; onChange: (method: PaymentMethod) => void }

const options = PAYMENT_METHODS.map((value) => ({ value, label: METHOD_LABELS[value] }))

export const MethodField = (props: Props) => <Choices label="¿Cómo pagaste?" options={options} {...props} />
