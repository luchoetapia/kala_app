import { useSyncExternalStore } from 'react'
import { alertService } from '../services/alertService.ts'
import { Alert } from './Alert.tsx'

/** Muestra lo que avisa `alertService`. Va una sola vez, en App. */
export function AlertList() {
  const alerts = useSyncExternalStore(alertService.subscribe, alertService.getAlerts)

  return (
    <div aria-live="polite" className="fixed inset-x-4 top-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-[400px]">
      {alerts.map(({ id, level, message }) => (
        <Alert
          key={id}
          level={level}
          onClose={() => alertService.dismiss(id)}
          className="shadow-lg transition duration-200 motion-reduce:transition-none starting:-translate-y-2 starting:opacity-0"
        >
          {message}
        </Alert>
      ))}
    </div>
  )
}
