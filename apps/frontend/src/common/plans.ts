export type Plan = { name: string; price: number; description: string; includes: string[] }

// shortcut: copia de los precios del catálogo; leerlos de la API cuando tenga una ruta pública.
export const PLANS: Plan[] = [
  {
    name: 'Esencial',
    price: 14900,
    description: 'Si trabajás sola, solo o de a dos.',
    includes: ['Hasta 2 profesionales', 'Turnos y clientes', 'Trabajos con foto', 'Stock de insumos', 'Caja simple'],
  },
  {
    name: 'Pro',
    price: 29900,
    description: 'Para equipos de hasta 5 que quieren recibir reservas online.',
    includes: [
      'Todo lo de Esencial',
      'Página de reservas',
      'Seña con Mercado Pago',
      '100 recordatorios de WhatsApp por mes',
      'Comisiones y reportes',
    ],
  },
  {
    name: 'IA',
    price: 49900,
    description: 'Para consultar y cargar datos chateando.',
    includes: ['Todo lo de Pro', 'Chat con IA en el panel, 300 mensajes por mes', 'Conexión con Claude y ChatGPT'],
  },
]
