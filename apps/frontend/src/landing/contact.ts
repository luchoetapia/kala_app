// Completar antes de salir a producción.
const WHATSAPP = '[TU NÚMERO]'
const EMAIL = '[TU EMAIL]'
const INSTAGRAM = '[TU USUARIO]'

const message = encodeURIComponent('¡Hola! Quiero probar Cala en mi negocio.')

// El link necesita el número completo, con 54 9 adelante.
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP.replace(/\D/g, '')}?text=${message}`

export const CONTACTS = [
  { label: 'WhatsApp', value: WHATSAPP, url: WHATSAPP_URL },
  { label: 'Email', value: EMAIL, url: `mailto:${EMAIL}` },
  { label: 'Instagram', value: INSTAGRAM, url: `https://www.instagram.com/${INSTAGRAM.replace('@', '')}` },
]
