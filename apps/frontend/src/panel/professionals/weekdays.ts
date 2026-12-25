/** Como en la API: 1 es lunes y 7 es domingo. */
export const WEEKDAYS = [
  { value: 1, short: 'Lu', label: 'Lunes' },
  { value: 2, short: 'Ma', label: 'Martes' },
  { value: 3, short: 'Mi', label: 'Miércoles' },
  { value: 4, short: 'Ju', label: 'Jueves' },
  { value: 5, short: 'Vi', label: 'Viernes' },
  { value: 6, short: 'Sá', label: 'Sábado' },
  { value: 7, short: 'Do', label: 'Domingo' },
]

/** En minúscula, para usarlos en una frase. */
export const weekdayNames = (days: number[]) => WEEKDAYS.filter(({ value }) => days.includes(value)).map(({ label }) => label.toLowerCase())
