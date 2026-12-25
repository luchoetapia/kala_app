import type { ReactNode } from 'react'
import type { AlertLevel } from '../services/alertService.ts'
import { Button } from './Button.tsx'

const levels: Record<AlertLevel, { color: string; label: string; icon: ReactNode }> = {
  info: { color: 'text-graphite', label: 'Información', icon: <path d="M10 9v5M10 6v.1" /> },
  success: { color: 'text-success', label: 'Listo', icon: <path d="m6.5 10.2 2.4 2.4 4.6-5" /> },
  warning: { color: 'text-warning', label: 'Atención', icon: <path d="M10 2.5 18 17H2zM10 8v4M10 14.5v.1" /> },
  error: { color: 'text-danger', label: 'Error', icon: <path d="M10 6v5M10 14v.1" /> },
}

type Props = {
  level: AlertLevel
  children: ReactNode
  /** Con fondo de aviso, para que se destaque dentro de una pantalla. */
  tinted?: boolean
  /** Sin `onClose` no se puede cerrar: sirve para dejarla fija en una pantalla. */
  onClose?: () => void
  /** Solo para ubicarla: ancho y márgenes. */
  className?: string
}

export function Alert({ level, children, tinted, onClose, className = '' }: Props) {
  const { color, label, icon } = levels[level]
  const urgent = level === 'warning' || level === 'error'

  return (
    <div
      role={urgent ? 'alert' : undefined}
      className={`flex items-start gap-3 rounded-xl border py-3 pl-4 ${onClose ? 'pr-2' : 'pr-4'} ${tinted ? 'border-notice-soft bg-notice-soft' : 'surface-white border-line'} ${className}`}
    >
      <svg
        viewBox="0 0 20 20"
        role="img"
        aria-label={label}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`mt-0.5 size-5 flex-none ${color}`}
      >
        {level !== 'warning' && <circle cx="10" cy="10" r="8" />}
        {icon}
      </svg>
      <div className="flex-1 leading-normal">{children}</div>
      {onClose && (
        <Button variant="text" size="sm" aria-label="Cerrar aviso" onClick={onClose} className="-my-2.5 w-11">
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="size-4"
          >
            <path d="M4 4l12 12M16 4 4 16" />
          </svg>
        </Button>
      )}
    </div>
  )
}
