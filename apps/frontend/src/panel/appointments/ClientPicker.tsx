import { formatPhone } from '@kala_app/shared'
import { useState } from 'react'
import { Alert } from '../../common/components/Alert.tsx'
import { Avatar } from '../../common/components/Avatar.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Combobox } from '../../common/components/Combobox.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { Input } from '../../common/components/Input.tsx'
import { useDebounced } from '../../common/helpers/useDebounced.ts'
import { useClientSearch, useSamePhone } from '../clients/useClients.ts'

/** Sin `id` todavía no existe: se crea al guardar el turno. */
export type PickedClient = { id?: string; name: string; phone: string }

const CREATE = 'create'

const phoneLabel = (phone: string | null) => (phone ? formatPhone(phone) : 'Sin teléfono')

type Props = {
  client: PickedClient | null
  optional?: boolean
  onChange: (client: PickedClient | null) => void
  /** Abre la ficha completa de uno nuevo, con lo que se había escrito. */
  onCreate: (name: string) => void
  /** Después de intentar guardar. */
  showErrors: boolean
  phoneError: boolean
}

export function ClientPicker({ client, optional, onChange, onCreate, showErrors, phoneError }: Props) {
  const [text, setText] = useState('')
  const name = text.trim()
  const { data } = useClientSearch(useDebounced(name, 200))
  const samePhone = useSamePhone(useDebounced(client && !client.id ? client.phone : ''))

  if (!client) {
    // Hasta que llega lo de este texto no se ofrece nada: Enter podría elegir a otra persona.
    const found = name && data?.search === name ? data.items : null
    const options = found?.map(({ id, name, phone }) => ({ value: id, label: name, detail: phoneLabel(phone) })) ?? []
    return (
      <div className="flex items-start gap-2.5">
        <Combobox
          label="Cliente"
          optional={optional}
          value={text}
          onChange={setText}
          options={found ? [...options, { value: CREATE, label: `Crear a ${name}`, start: <Icon name="plus" className="size-5" /> }] : []}
          onPick={({ value }) => {
            const picked = found?.find(({ id }) => id === value)
            onChange(picked ? { id: picked.id, name: picked.name, phone: picked.phone ?? '' } : { name, phone: '' })
          }}
          autoPick
          start={<Icon name="search" className="size-5.5" />}
          placeholder="Nombre o teléfono"
          maxLength={80}
          error={showErrors ? 'Elegí un cliente o creá uno nuevo.' : undefined}
          className="min-w-0 flex-1"
        />
        <Button variant="subtle" aria-label="Nuevo cliente" onClick={() => onCreate(name)} className="mt-8 min-h-13! gap-2 pl-3.5!">
          <Icon name="plus" className="size-5" />
          Nuevo
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="font-semibold">Cliente</p>
        <div className="flex items-center gap-3 rounded-[14px] border border-line py-2 pr-2 pl-3.5">
          <Avatar name={client.name} variant="person" size="sm" />
          <div className="min-w-0 flex-1 leading-snug">
            <p className="text-[17px] font-semibold wrap-anywhere">{client.name}</p>
            <p className="text-[15px] text-gray">{client.id ? phoneLabel(client.phone || null) : 'Cliente nuevo'}</p>
          </div>
          <Button
            variant="text"
            size="sm"
            onClick={() => {
              setText('')
              onChange(null)
            }}
            className="px-2.5"
          >
            Cambiar
          </Button>
        </div>
      </div>
      {!client.id && (
        <Input
          label="Teléfono"
          optional
          type="tel"
          autoComplete="off"
          maxLength={30}
          value={client.phone}
          onChange={(event) => onChange({ ...client, phone: event.target.value })}
          help="Con código de área. El resto de la ficha la completás después."
          error={phoneError ? 'Revisá el número. Escribilo con código de área, como 11 5555-0100.' : undefined}
        />
      )}
      {!client.id && samePhone && (
        <Alert level="warning" tinted>
          {samePhone.name} ya tiene este teléfono. Si lo comparten, podés seguir igual.
          {!samePhone.isArchived && (
            <Button
              variant="text"
              size="sm"
              onClick={() => onChange({ id: samePhone.id, name: samePhone.name, phone: samePhone.phone ?? '' })}
              className="-mb-2 flex! text-left"
            >
              Elegir a {samePhone.name}
            </Button>
          )}
        </Alert>
      )}
    </>
  )
}
