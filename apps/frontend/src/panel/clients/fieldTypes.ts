import type { FieldType } from '@kala_app/shared'

/** En el orden en que se ofrecen. */
export const FIELD_TYPE_LABELS: Record<FieldType, { label: string; help: string }> = {
  text: { label: 'Texto', help: 'Para escribir libremente.' },
  number: { label: 'Número', help: 'Por ejemplo, una medida.' },
  date: { label: 'Fecha', help: 'Día, mes y año.' },
  time: { label: 'Hora', help: 'Por ejemplo, cuándo prefiere que la llamen.' },
  boolean: { label: 'Sí o no', help: 'También puede quedar sin responder.' },
  single_choice: { label: 'Una opción', help: 'Se elige una de la lista.' },
  multiple_choice: { label: 'Varias opciones', help: 'Se pueden elegir todas las que correspondan.' },
}
