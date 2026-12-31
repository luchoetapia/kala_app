import { type Client, clientSchema, customValuesSchema, type FieldType, formatPhone, lastDayOf } from '@kala_app/shared'
import { useState } from 'react'
import { Alert } from '../../common/components/Alert.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { Select } from '../../common/components/Select.tsx'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import { MONTHS } from './clientLabels.ts'
import { CustomFieldInput } from './CustomFieldInput.tsx'
import { type Choice, readCustomValue } from './readCustomValue.ts'
import { useSamePhone, useSaveClient } from './useClients.ts'
import { type CustomField, useCustomFields } from './useCustomFields.ts'

const MESSAGES = {
  name: 'Escribí el nombre del cliente.',
  phone: 'Revisá el número. Escribilo con código de área, como 11 5555-0100.',
  email: 'Escribí un email válido, como nombre@correo.com.',
  birthDay: 'Completá un día y un mes que existan, o dejá los dos vacíos.',
}

const FIELD_MESSAGES: Partial<Record<FieldType, string>> = {
  number: 'Poné un número, como 12 o 12,5.',
  date: 'Poné una fecha que exista, como 05/01/2027.',
  time: 'Poné una hora, como 09:30.',
}

type Props = {
  client?: Client
  /** Con lo que arranca uno nuevo. */
  initialName?: string
  onCreated?: (client: Client) => void
  onClose: () => void
}

/** Con `client` lo edita; sin él, crea uno. */
export function ClientForm(props: Props) {
  const { data, isError, refetch } = useCustomFields()

  return (
    <Modal title={props.client ? 'Editar cliente' : 'Nuevo cliente'} size="lg" onClose={props.onClose}>
      {data ? (
        <Fields customFields={data.filter((field) => field.isActive)} {...props} />
      ) : (
        <ModalBody>
          <LoadState failed={isError} message="No pudimos cargar los campos de la ficha." onRetry={refetch} />
        </ModalBody>
      )}
    </Modal>
  )
}

/** Solo lo que cambió: lo demás pudo haberlo editado otra persona mientras tanto. */
function changesOf<T extends object>(values: T, saved: object): Partial<T> {
  const before = saved as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key] ?? null)),
  ) as Partial<T>
}

function Fields({ client, initialName, onCreated, customFields, onClose }: Props & { customFields: CustomField[] }) {
  const withReminders = usePanel().active.access.features.includes('whatsapp_reminders')
  const { create, update } = useSaveClient()
  const [phone, setPhone] = useState(client?.phone ? formatPhone(client.phone) : '')
  const [birthDay, setBirthDay] = useState(`${client?.birthDay ?? ''}`)
  const [birthMonth, setBirthMonth] = useState(`${client?.birthMonth ?? ''}`)
  const [choices, setChoices] = useState<Record<string, Choice>>(() => (client?.customValues ?? {}) as Record<string, Choice>)
  const { error, clearError, showErrors, formProps } = useFieldErrors({
    ...MESSAGES,
    ...Object.fromEntries(customFields.map(({ id, type }) => [id, FIELD_MESSAGES[type]])),
  })
  const samePhone = useSamePhone(useDebounced(phone), client?.id)

  /** No deja escribir un día que ese mes no tiene. */
  function changeDay(text: string) {
    if (/^\d{0,2}$/.test(text) && text !== '00' && Number(text) <= lastDayOf(Number(birthMonth))) setBirthDay(text)
  }

  /** Si el día no entra en el mes nuevo, queda en el último. */
  function changeMonth(month: string) {
    setBirthMonth(month)
    const last = lastDayOf(Number(month))
    if (Number(birthDay) > last) setBirthDay(`${last}`)
  }

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const values = clientSchema.safeParse({
      name: fields.name,
      phone: phone.trim() || null,
      email: fields.email.trim() || null,
      birthDay: birthDay ? Number(birthDay) : null,
      birthMonth: birthMonth ? Number(birthMonth) : null,
      notes: fields.notes.trim() || null,
      // Sin recordatorios en el plan no se pregunta: queda como estaba.
      acceptsReminders: withReminders ? 'acceptsReminders' in fields : (client?.acceptsReminders ?? false),
      isArchived: client?.isArchived ?? false,
    })
    const customValues = customValuesSchema(customFields).safeParse(
      Object.fromEntries(customFields.map((field) => [field.id, readCustomValue(field, choices[field.id], fields)])),
    )
    if (!values.success || !customValues.success) {
      return showErrors([...(values.error?.issues ?? []), ...(customValues.error?.issues ?? [])])
    }

    if (client) {
      const changes = {
        ...changesOf(values.data, client),
        customValues: changesOf(customValues.data, client.customValues),
      }
      await update(client.id, changes, 'Guardamos los cambios.')
    } else {
      onCreated?.(await create({ ...values.data, customValues: customValues.data }))
    }
    onClose()
  })

  return (
    <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <ModalBody>
        <Input
          label="Nombre y apellido"
          name="name"
          defaultValue={client?.name ?? initialName}
          maxLength={80}
          autoComplete="off"
          error={error('name')}
        />
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Input
            label="Teléfono"
            optional
            type="tel"
            name="phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={30}
            autoComplete="off"
            error={error('phone')}
            help="Con código de área."
          />
          <Input
            label="Email"
            optional
            type="email"
            name="email"
            defaultValue={client?.email ?? ''}
            maxLength={120}
            autoComplete="off"
            error={error('email')}
          />
        </div>
        {samePhone && (
          <Alert level="warning" tinted>
            {samePhone.name} ya tiene este teléfono. Si lo comparten, podés guardarlo igual.
          </Alert>
        )}
        {withReminders && (
          <Checkbox
            boxed
            name="acceptsReminders"
            defaultChecked={client?.acceptsReminders}
            description="Marcalo solo si te dijo que sí. WhatsApp exige que lo haya aceptado."
          >
            Acepta recordatorios por WhatsApp
          </Checkbox>
        )}
        <fieldset>
          <legend className="mb-2 font-semibold">
            Cumpleaños <span className="font-normal text-gray">(opcional)</span>
          </legend>
          <div className="grid max-w-96 grid-cols-[88px_1fr] gap-3">
            <Input
              label="Día"
              name="birthDay"
              value={birthDay}
              onChange={(event) => changeDay(event.target.value)}
              inputMode="numeric"
              maxLength={2}
              autoComplete="off"
              error={error('birthDay') && 'Revisalo.'}
            />
            <Select
              label="Mes"
              value={birthMonth}
              onChange={changeMonth}
              options={[{ value: '', label: 'Sin elegir' }, ...MONTHS]}
            />
          </div>
          {error('birthDay') && (
            <p role="alert" className="mt-2 text-[15px] leading-snug text-danger">
              {error('birthDay')}
            </p>
          )}
        </fieldset>
        {customFields.length > 0 && (
          <section className="flex flex-col gap-5 border-t border-divider pt-5">
            <Heading as="h3" size="sm">
              Ficha
            </Heading>
            {customFields.map((field) => (
              <CustomFieldInput
                key={field.id}
                field={field}
                value={client?.customValues[field.id]}
                choice={choices[field.id]}
                onChoose={(choice) => setChoices({ ...choices, [field.id]: choice })}
                error={error(field.id)}
                onEdit={() => clearError(field.id)}
              />
            ))}
          </section>
        )}
        <Input
          label="Notas"
          optional
          multiline
          name="notes"
          defaultValue={client?.notes ?? ''}
          maxLength={2000}
          help="Las ve todo tu equipo."
        />
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={sending}>
          {sending ? 'Guardando…' : client ? 'Guardar cambios' : 'Crear cliente'}
        </Button>
      </ModalFooter>
    </form>
  )
}
