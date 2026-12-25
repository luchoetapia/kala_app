import { type ScheduleSlot, scheduleSchema } from '@kala_app/shared'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { WEEKDAYS } from './weekdays.ts'

type Props = {
  slots: ScheduleSlot[]
  onChange: (slots: ScheduleSlot[]) => void
  /** Marca los días con horas mal cargadas; recién después de intentar guardar. */
  showErrors: boolean
}

const ERROR = 'Revisá las horas: cada franja termina después de empezar y no se pisa con otra.'

/** La semana de trabajo: cada día puede tener varias franjas. */
export function ScheduleFields({ slots, onChange, showErrors }: Props) {
  function toggle(weekday: number, works: boolean) {
    const others = slots.filter((slot) => slot.weekday !== weekday)
    if (!works) return onChange(others)
    // Copia las franjas del día cargado anterior, para no repetirlas a mano.
    const days = [...new Set(slots.map((slot) => slot.weekday))].sort()
    const source = days.findLast((day) => day < weekday) ?? days[0]
    const copied = slots.filter((slot) => slot.weekday === source)
    const added = copied.length ? copied : [{ startTime: '09:00', endTime: '18:00' }]
    onChange([...others, ...added.map((slot) => ({ ...slot, weekday }))])
  }

  const edit = (slot: ScheduleSlot, change: Partial<ScheduleSlot>) =>
    onChange(slots.map((other) => (other === slot ? { ...slot, ...change } : other)))

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-0.5">
        <Heading as="h3" size="sm">
          Horarios
        </Heading>
        <p className="text-[15px] text-gray">Marcá los días que atiende. Los podés cargar más tarde.</p>
      </div>
      <div className="flex flex-col">
        {WEEKDAYS.map(({ value, label }) => {
          const daySlots = slots.filter(({ weekday }) => weekday === value)
          const error = showErrors && !scheduleSchema.safeParse(daySlots).success ? ERROR : undefined
          return (
            <div key={value} role="group" aria-label={label} className="flex flex-col gap-x-3 py-1 sm:flex-row sm:items-start">
              <div className="w-32 flex-none">
                <Checkbox checked={daySlots.length > 0} onChange={(event) => toggle(value, event.target.checked)}>
                  {label}
                </Checkbox>
              </div>
              {daySlots.length ? (
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {daySlots.map((slot, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        compact
                        type="time"
                        label={`${label}, desde`}
                        value={slot.startTime}
                        onChange={(event) => edit(slot, { startTime: event.target.value })}
                        error={error}
                        className="min-w-0 flex-1"
                      />
                      a
                      <Input
                        compact
                        type="time"
                        label={`${label}, hasta`}
                        value={slot.endTime}
                        onChange={(event) => edit(slot, { endTime: event.target.value })}
                        error={error}
                        className="min-w-0 flex-1"
                      />
                      {i === 0 ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Agregar otra franja el ${label.toLowerCase()}`}
                          title="Agregar otra franja"
                          onClick={() => onChange([...slots, { weekday: value, startTime: '', endTime: '' }])}
                        >
                          <Icon name="plus" className="size-5.5" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Quitar esta franja del ${label.toLowerCase()}`}
                          title="Quitar esta franja"
                          onClick={() => onChange(slots.filter((other) => other !== slot))}
                        >
                          <Icon name="close" className="size-5" />
                        </Button>
                      )}
                    </div>
                  ))}
                  {error && <p className="text-[15px] leading-snug text-danger">{error}</p>}
                </div>
              ) : (
                <p className="hidden min-h-11 items-center text-gray sm:flex">No atiende</p>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
