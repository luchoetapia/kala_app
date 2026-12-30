import { type Client, formatPhone } from '@kala_app/shared'
import { type ReactNode, useState } from 'react'
import { Avatar } from '../../common/components/Avatar.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { FactList } from '../components/FactList.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import { birthdayLabel, customValueLabel } from './clientLabels.ts'
import { ContactMenu } from './ContactMenu.tsx'
import { useClient, useSaveClient } from './useClients.ts'
import { useCustomFields } from './useCustomFields.ts'

type Props = {
  client: Client
  onClose: () => void
  /** Sin esto la ficha es solo para mirar. */
  onEdit?: (client: Client) => void
}

const missing = (text: string) => <span className="font-normal text-gray">{text}</span>

export function ClientDetail({ client: listed, onClose, onEdit }: Props) {
  const { active, business } = usePanel()
  const isOwner = business.role === 'owner'
  const { data: client = listed } = useClient(listed)
  const fields = useCustomFields()
  const { update } = useSaveClient()
  const [deleting, setDeleting] = useState(false)
  const { id, name, phone, email, notes, acceptsReminders, isArchived, customValues } = client

  const { sending, onSubmit } = useSubmit(async () => {
    await update(id, { isArchived: !isArchived }, isArchived ? `${name} vuelve a estar en tus clientes.` : `Archivaste a ${name}.`)
    onClose()
  })

  if (deleting) return <DeleteClient client={client} onClose={onClose} onBack={() => setDeleting(false)} />

  const facts: ReactNode[][] = [
    [
      'Teléfono',
      phone ? (
        <ContactMenu
          label="Teléfono"
          value={formatPhone(phone)}
          write={{ href: `https://wa.me/${phone.slice(1)}`, icon: 'chat', label: 'Escribir por WhatsApp' }}
          copyLabel="Copiar número"
        />
      ) : (
        missing('Sin cargar')
      ),
    ],
    [
      'Email',
      email ? (
        <ContactMenu
          label="Email"
          value={email}
          write={{ href: `mailto:${email}`, icon: 'mail', label: 'Escribir un email' }}
          copyLabel="Copiar email"
        />
      ) : (
        missing('Sin cargar')
      ),
    ],
  ]
  if (active.access.features.includes('whatsapp_reminders')) {
    facts.push(['Recordatorios por WhatsApp', acceptsReminders ? 'Los acepta' : missing('No los aceptó')])
  }
  facts.push(['Cumpleaños', birthdayLabel(client) ?? missing('Sin cargar')])

  const customFacts = fields.data
    ?.filter((field) => field.isActive)
    .map((field) => [
      field.label,
      customValueLabel(field, customValues[field.id]) ?? missing(field.type === 'boolean' ? 'Sin responder' : 'Sin cargar'),
    ])

  return (
    <Modal
      title={name}
      brand
      subtitle={isArchived ? 'Archivado' : undefined}
      start={<Avatar name={name} variant="person" />}
      size="lg"
      onClose={onClose}
    >
      <ModalBody>
        <FactList facts={facts} />
        {!customFacts && (
          <LoadState failed={fields.isError} message="No pudimos cargar los campos de la ficha." onRetry={fields.refetch} />
        )}
        {!!customFacts?.length && (
          <section className="flex flex-col gap-2.5">
            <Heading as="h3" size="sm">
              Ficha
            </Heading>
            <FactList facts={customFacts} />
          </section>
        )}
        {notes && (
          <section className="flex flex-col gap-1.5">
            <Heading as="h3" size="sm">
              Notas
            </Heading>
            <p className="whitespace-pre-line wrap-anywhere text-muted">{notes}</p>
          </section>
        )}
        {isOwner && onEdit && (
          <div className="text-danger">
            <Button variant="text" size="sm" onClick={() => setDeleting(true)}>
              Borrar cliente
            </Button>
          </div>
        )}
      </ModalBody>
      {onEdit && (
        <ModalFooter>
          {isOwner && (
            <form onSubmit={onSubmit}>
              <Button type="submit" variant="subtle" disabled={sending}>
                {isArchived ? 'Reactivar' : 'Archivar'}
              </Button>
            </form>
          )}
          <Button onClick={() => onEdit(client)}>Editar</Button>
        </ModalFooter>
      )}
    </Modal>
  )
}

function DeleteClient({ client, onClose, onBack }: { client: Client; onClose: () => void; onBack: () => void }) {
  const { remove } = useSaveClient()
  const { sending, onSubmit } = useSubmit(async () => {
    await remove(client)
    onClose()
  })

  return (
    <Modal title={`¿Borrar a ${client.name}?`} onClose={onClose}>
      <ModalBody>
        <p className="text-[17px] text-muted">Se borran sus datos de contacto, la ficha y las notas.</p>
        <p className="text-[17px] font-semibold">No se puede deshacer.</p>
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onBack}>
          Volver a la ficha
        </Button>
        <form onSubmit={onSubmit}>
          <Button type="submit" variant="danger" disabled={sending}>
            {sending ? 'Borrando…' : 'Borrar cliente'}
          </Button>
        </form>
      </ModalFooter>
    </Modal>
  )
}
