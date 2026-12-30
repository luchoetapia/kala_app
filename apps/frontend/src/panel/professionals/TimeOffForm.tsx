import { timeOffSchema } from '@kala_app/shared'
import { useState } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { DateInput } from '../../common/components/DateInput.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { TimeInput } from '../../common/components/TimeInput.tsx'
import { addDays } from '../../common/helpers/calendar.ts'
import { toInstant } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { useToday } from '../useNow.ts'
import { usePanel } from '../usePanel.ts'
import { useSaveProfessional } from './useProfessionals.ts'

const MESSAGES = {
  startAt: 'Elegí cuándo empieza.',
  endAt: 'Tiene que terminar después de empezar, y de hoy en adelante.',
}

const nextDay = (date: string) => (Number.isNaN(Date.parse(date)) ? '' : addDays(date, 1))

type Props = { professional: { id: string; name: string }; onClose: () => void; onBack: () => void }

export function TimeOffForm({ professional: { id, name }, onClose, onBack }: Props) {
  const { timezone } = usePanel().business
  const { addTimeOff } = useSaveProfessional()
  const { error, clearError, showErrors, formProps } = useFieldErrors(MESSAGES)
  const [allDay, setAllDay] = useState(true)
  const today = useToday()
  const startProps = { error: error('startAt'), onChange: () => clearError('startAt') }
  const endProps = { error: error('endAt'), onChange: () => clearError('endAt') }

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const result = timeOffSchema.safeParse({
      professionalId: id,
      startAt: toInstant(fields.startDate, allDay ? '00:00' : fields.startTime, timezone),
      // El fin ya está libre: hasta el 20 inclusive termina el 21 a las 00:00.
      endAt: allDay
        ? toInstant(nextDay(fields.endDate), '00:00', timezone)
        : toInstant(fields.startDate, fields.endTime, timezone),
      reason: fields.reason.trim() || null,
    })
    if (!result.success) {
      // Sin campo es que termina antes de empezar.
      return showErrors(result.error.issues.map(({ path }) => ({ path: path.length ? path : ['endAt'] })))
    }
    const { startAt, endAt, reason } = result.data
    if (endAt.getTime() <= Date.now()) return showErrors([{ path: ['endAt'] }])
    await addTimeOff(id, { startAt, endAt, reason })
    onBack()
  })

  return (
    <Modal title="Agregar ausencia" subtitle={name} size="lg" onClose={onClose}>
      <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <Checkbox checked={allDay} onChange={(event) => setAllDay(event.target.checked)}>
            Todo el día
          </Checkbox>
          <div className={`grid gap-x-4 gap-y-5 ${allDay ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            <DateInput label={allDay ? 'Primer día ausente' : 'Día'} today={today} name="startDate" {...startProps} />
            {allDay ? (
              <DateInput key="endDate" label="Último día ausente" today={today} name="endDate" {...endProps} />
            ) : (
              <>
                <TimeInput key="startTime" label="Desde" name="startTime" onChange={startProps.onChange} />
                <TimeInput key="endTime" label="Hasta" name="endTime" {...endProps} />
              </>
            )}
          </div>
          <Input
            label="Motivo"
            optional
            name="reason"
            maxLength={200}
            autoComplete="off"
            placeholder="Vacaciones, franco, trámite"
          />
        </ModalBody>
        <ModalFooter>
          <Button variant="subtle" onClick={onBack}>
            Volver a la ficha
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? 'Guardando…' : 'Guardar ausencia'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
