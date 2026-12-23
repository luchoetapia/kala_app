export type AlertLevel = 'info' | 'success' | 'warning' | 'error'
export type AlertItem = { id: number; level: AlertLevel; message: string }

// Las advertencias y los errores quedan hasta que alguien los cierra.
const AUTO_DISMISS_MS = 5_000

let alerts: readonly AlertItem[] = []
let nextId = 1
const listeners = new Set<() => void>()

function setAlerts(next: readonly AlertItem[]) {
  alerts = next
  listeners.forEach((listener) => listener())
}

function dismiss(id: number) {
  setAlerts(alerts.filter((alert) => alert.id !== id))
}

function show(level: AlertLevel, message: string) {
  const id = nextId++
  // Si varios pedidos fallan por lo mismo, se avisa una sola vez.
  const others = alerts.filter((alert) => alert.level !== level || alert.message !== message)
  setAlerts([...others, { id, level, message }])
  if (level === 'info' || level === 'success') setTimeout(() => dismiss(id), AUTO_DISMISS_MS)
}

export const alertService = {
  info: (message: string) => show('info', message),
  success: (message: string) => show('success', message),
  warning: (message: string) => show('warning', message),
  error: (message: string) => show('error', message),
  dismiss,
  getAlerts: () => alerts,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
