import type { ProfessionalProfile } from './useProfessionals.ts'

/** Con qué usuario entra a la app. */
export function userLabel(user: ProfessionalProfile['user']): string {
  if (!user) return 'Sin usuario'
  if (user.isMe) return `Tu usuario, ${user.email}`
  return user.status === 'invited' ? `Invitación enviada a ${user.email}` : user.email
}
