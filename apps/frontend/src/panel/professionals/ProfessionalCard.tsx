import { Avatar } from '../../common/components/Avatar.tsx'
import { Badge } from '../../common/components/Badge.tsx'
import { WarningBadge } from '../../common/components/WarningBadge.tsx'
import { formatList } from '../../common/helpers/format.ts'
import { ItemCard } from '../components/ItemCard.tsx'
import { usePanel } from '../usePanel.ts'
import { timeOffNotice } from './timeOffLabel.ts'
import type { ListedProfessional } from './useProfessionals.ts'
import { WEEKDAYS, weekdayNames } from './weekdays.ts'

type Props = { professional: ListedProfessional; onOpen: () => void; onEdit: () => void }

export function ProfessionalCard({ professional, onOpen, onEdit }: Props) {
  const { timezone } = usePanel().business
  const { name, photoUrl, phone, isActive, user, weekdays, upcomingTimeOff } = professional
  const notice = isActive && upcomingTimeOff && timeOffNotice(upcomingTimeOff, timezone)

  return (
    <ItemCard
      name={name}
      start={
        <div className="relative flex-none">
          <Avatar name={name} variant="person" src={photoUrl} />
          {notice && <WarningBadge className="-top-4 -right-4">{notice}</WarningBadge>}
        </div>
      }
      subtitle={
        <>
          {phone ?? 'Sin teléfono'}
          {!isActive && <Badge>Inactivo</Badge>}
          {isActive && user?.isMe && <Badge>Vos</Badge>}
        </>
      }
      onOpen={onOpen}
      onEdit={onEdit}
      className="gap-5"
    >
      {weekdays.length ? (
        <div role="img" aria-label={`Atiende ${formatList(weekdayNames(weekdays))}`} className="mt-auto flex gap-0.5 text-sm">
          {WEEKDAYS.map(({ value, short }) => (
            <span
              key={value}
              className={`grid h-7 w-6.5 place-items-center rounded-[7px] ${weekdays.includes(value) ? 'bg-line/75 font-semibold' : 'text-gray'}`}
            >
              {short}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-auto flex min-h-7 items-center text-gray">Sin horarios cargados</p>
      )}
    </ItemCard>
  )
}
