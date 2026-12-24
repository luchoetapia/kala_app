import { Card } from './Card.tsx'

type Props = {
  title: string
  appointments: { time: string; client: string; service: string; status: string }[]
  /** Solo para ubicarla: ancho y márgenes. */
  className?: string
}

export function AppointmentList({ title, appointments, className }: Props) {
  return (
    <Card className={className}>
      <p className="pb-2 text-[22px] font-semibold tracking-[-0.02em]">{title}</p>
      <ul className="divide-y divide-divider">
        {appointments.map(({ time, client, service, status }) => (
          <li key={time} className="flex items-baseline gap-4 py-3 text-[17px] leading-tight last:pb-0">
            <span className="w-[50px] flex-none font-medium tabular-nums">{time}</span>
            <span className="flex-1">
              <strong className="block font-semibold">{client}</strong>
              <span className="text-[15px] text-gray">{service}</span>
            </span>
            <span className="text-[15px] text-muted">{status}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
