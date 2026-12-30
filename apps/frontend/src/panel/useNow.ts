import { useEffect, useState } from 'react'
import { dayOf } from '../common/helpers/calendar.ts'
import { usePanel } from './usePanel.ts'

/** La hora actual, al día con un margen de medio minuto. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** La fecha del negocio, como 2027-01-05. */
export const useToday = () => dayOf(useNow(), usePanel().business.timezone)
