import { formatDay } from '../../common/helpers/calendar.ts'
import { capitalize } from '../appointments/appointmentLabels.ts'

/** Martes 5 de enero. En el celular, sin el día de la semana, para que entre. */
export const DayLabel = ({ day }: { day: string }) => (
  <>
    <span className="max-sm:hidden">{capitalize(formatDay(day, 'long')).split(' ')[0]} </span>
    {formatDay(day, 'yearless')}
  </>
)
