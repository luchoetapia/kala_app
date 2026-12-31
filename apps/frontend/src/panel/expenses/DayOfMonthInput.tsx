import { Input } from '../../common/components/Input.tsx'

export function DayOfMonthInput({ defaultValue, error }: { defaultValue?: number; error?: string }) {
  return (
    <Input
      label="Día del mes en que vence"
      name="dayOfMonth"
      defaultValue={defaultValue}
      inputMode="numeric"
      maxLength={2}
      autoComplete="off"
      placeholder="10"
      help="En un mes más corto, vence el último día."
      error={error}
      className="sm:max-w-60"
    />
  )
}
