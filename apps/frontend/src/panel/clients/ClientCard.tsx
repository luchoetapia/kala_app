import { type Client, formatPhone } from '@kala_app/shared'
import { Avatar } from '../../common/components/Avatar.tsx'
import { Badge } from '../../common/components/Badge.tsx'
import { ItemCard } from '../components/ItemCard.tsx'
import { usePanel } from '../usePanel.ts'
import { isBirthday } from './clientLabels.ts'

type Props = {
  client: Client
  onOpen: () => void
  /** Sin esto no se muestra el lápiz. */
  onEdit?: () => void
}

export function ClientCard({ client, onOpen, onEdit }: Props) {
  const { timezone } = usePanel().business
  const { name, phone, isArchived } = client

  return (
    <ItemCard
      name={name}
      start={<Avatar name={name} variant="person" />}
      subtitle={
        <>
          {phone ? formatPhone(phone) : 'Sin teléfono'}
          {isArchived && <Badge>Archivado</Badge>}
          {!isArchived && isBirthday(client, timezone) && <Badge>Cumple hoy</Badge>}
        </>
      }
      onOpen={onOpen}
      onEdit={onEdit}
    />
  )
}
