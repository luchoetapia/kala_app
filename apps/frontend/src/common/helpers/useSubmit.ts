import { type SubmitEvent, useState } from 'react'
import { ApiError } from '../services/apiService.ts'

/** Envía un formulario una sola vez por vez. Los errores de la API ya los avisa `apiService`. */
export function useSubmit(send: (fields: Record<string, string>) => Promise<unknown>) {
  const [sending, setSending] = useState(false)

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending) return
    setSending(true)
    try {
      await send(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
    } finally {
      setSending(false)
    }
  }

  return { sending, onSubmit }
}
