import { Button } from '../../common/components/Button.tsx'

type Props = { failed: boolean; /** Lo que se dice si falló. */ message: string; onRetry: () => void }

/** Mientras no hay datos para mostrar. */
export function LoadState({ failed, message, onRetry }: Props) {
  if (!failed) return <p className="text-lg text-muted">Cargando…</p>
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-lg">{message}</p>
      <Button variant="outline" onClick={onRetry}>
        Reintentar
      </Button>
    </div>
  )
}
