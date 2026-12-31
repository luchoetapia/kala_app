import { Button } from '../../common/components/Button.tsx'
import { Input } from '../../common/components/Input.tsx'
import type { Option } from '../../common/components/OptionList.tsx'
import { Select } from '../../common/components/Select.tsx'
import { formatDuration } from '../../common/helpers/format.ts'
import { priceLabel } from '../services/priceLabel.ts'
import type { Service } from '../services/useServices.ts'
import { isValidDuration, priceText, readPrice, type Row } from './rows.ts'

type Props = {
  row: Row
  onChange: (row: Row) => void
  services: Service[]
  /** Sin esto no se pregunta: es quien lo carga. */
  professionals?: Option[]
  /** De qué hora a qué hora, si ya se sabe. */
  times: string | null
  /** Con más de uno llevan título y se pueden quitar. */
  number?: number
  onRemove: () => void
  showErrors: boolean
}

export function ItemFields({ row, onChange, services, professionals, times, number, onRemove, showErrors }: Props) {
  const wrong = (isWrong: boolean, message: string) => (showErrors && isWrong ? message : undefined)

  return (
    <fieldset className="flex min-w-0 flex-col gap-4.5 border-t border-divider pt-5">
      {number && (
        <div className="-mb-1 flex items-center justify-between gap-3">
          <p className="text-lg font-semibold">Servicio {number}</p>
          <Button variant="text" size="sm" aria-label={`Quitar el servicio ${number}`} onClick={onRemove} className="-my-2">
            Quitar
          </Button>
        </div>
      )}
      <div className="grid gap-x-3 gap-y-4.5 sm:grid-cols-2">
        <Select
          label="Servicio"
          placeholder="Elegí un servicio"
          options={services.map(({ id, name, durationMinutes, price }) => ({
            value: id,
            label: name,
            detail: `${formatDuration(durationMinutes)}, ${price === null ? 'a definir' : priceLabel(price)}`,
          }))}
          searchable={services.length > 8}
          value={row.serviceId}
          onChange={(serviceId) => {
            const { durationMinutes, price } = services.find(({ id }) => id === serviceId)!
            onChange({ ...row, serviceId, minutes: `${durationMinutes}`, price: priceText(price) })
          }}
          error={wrong(!row.serviceId, 'Elegí qué se va a hacer.')}
          className={professionals ? '' : 'sm:col-span-2'}
        />
        {professionals && (
          <Select
            label="Profesional"
            placeholder="Elegí quién atiende"
            options={professionals}
            value={row.professionalId}
            onChange={(professionalId) => onChange({ ...row, professionalId })}
            error={wrong(!row.professionalId, 'Elegí quién atiende.')}
          />
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4.5 sm:grid-cols-3">
        <Input
          label="Duración"
          end="min"
          inputMode="numeric"
          autoComplete="off"
          value={row.minutes}
          onChange={(event) => onChange({ ...row, minutes: event.target.value.replace(/\D/g, '').slice(0, 4) })}
          error={wrong(!!row.serviceId && !isValidDuration(row.minutes), 'Entre 1 y 1440 minutos.')}
        />
        <Input
          label="Precio"
          start="$"
          placeholder="A definir"
          inputMode="decimal"
          autoComplete="off"
          value={row.price}
          onChange={(event) => onChange({ ...row, price: event.target.value })}
          error={wrong(Number.isNaN(readPrice(row.price)), 'Poné un precio, como 15.000.')}
        />
        <div className="flex flex-col gap-2">
          <p className="font-semibold">Horario</p>
          <p role="status" className={`flex min-h-13 items-center text-[17px] tabular-nums ${times ? '' : 'text-gray'}`}>
            {times ?? 'Se calcula solo'}
          </p>
        </div>
      </div>
    </fieldset>
  )
}
