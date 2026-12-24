import { useEffect, useRef, useSyncExternalStore } from 'react'
import { alertService } from '../services/alertService.ts'
import { Alert } from './Alert.tsx'

/** Muestra lo que avisa `alertService`. Va una sola vez, en App. */
export function AlertList() {
  const alerts = useSyncExternalStore(alertService.subscribe, alertService.getAlerts)
  const listRef = useRef<HTMLDivElement>(null)

  // Un modal abierto tapa todo lo demás: volver a mostrarla la pone por encima.
  useEffect(() => {
    listRef.current?.hidePopover()
    listRef.current?.showPopover()
  }, [alerts])

  return (
    <div
      ref={listRef}
      popover="manual"
      aria-live="polite"
      className="fixed inset-auto top-4 right-4 left-4 m-0 w-auto flex-col gap-2 overflow-visible bg-transparent open:flex sm:left-auto sm:w-[400px]"
    >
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
