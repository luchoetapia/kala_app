import { addDays, mondayOf } from '../../common/helpers/calendar.ts'
import { DateNav } from '../components/DateNav.tsx'
import { DayLabel } from '../components/DayLabel.tsx'
import { weekLabel } from './appointmentLabels.ts'

type Props = { day: string; today: string; mode: 'day' | 'week'; onChange: (day: string) => void }

/** Qué día o semana se mira. */
export function AgendaNav({ mode, ...props }: Props) {
  const { day, today } = props
  if (mode === 'day') {
    return (
      <DateNav {...props} isNow={day === today}>
        <DayLabel day={day} />
      </DateNav>
    )
  }
  const monday = mondayOf(day)
  return (
    <DateNav {...props} step={7} previousLabel="Semana anterior" nextLabel="Semana siguiente" isNow={monday === mondayOf(today)}>
      {weekLabel(monday, addDays(monday, 6))}
    </DateNav>
  )
}
