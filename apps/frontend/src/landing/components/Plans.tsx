import { Button } from '../../common/components/Button.tsx'
import { Card } from '../../common/components/Card.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { formatMoney } from '../../common/helpers/format.ts'
import { Section } from './Section.tsx'

// shortcut: copia de los precios del catálogo; leerlos de la API cuando tenga una ruta pública.
const plans = [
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
    highlighted: true,
  },
  {
    name: 'IA',
    price: 49900,
    description: 'Para consultar y cargar datos chateando.',
    includes: ['Todo lo de Pro', 'Chat con IA en el panel, 300 mensajes por mes', 'Conexión con Claude y ChatGPT'],
  },
]

export function Plans() {
  return (
    <Section id="planes" surface="mist">
      <Heading as="h2" size="lg">
        Elegí tu plan.
      </Heading>
      <div className="grid gap-4 py-8 lg:grid-cols-3 lg:py-12">
        {plans.map(({ name, price, description, includes, highlighted }) => (
          <Card key={name} surface={highlighted ? 'ink' : 'white'} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <h3 className="text-[26px] leading-tight font-semibold tracking-[-0.02em]">{name}</h3>
              <p className="text-[17px] leading-snug text-muted lg:min-h-12">{description}</p>
            </div>
            <p className="text-[17px] text-muted">
              <strong className="text-[44px] leading-none font-bold tracking-[-0.03em] text-brand tabular-nums">
                {formatMoney(price)}
              </strong>{' '}
              por mes
            </p>
            <ul className="flex-1 divide-y divide-divider border-t border-divider text-[17px] leading-snug">
              {includes.map((item) => (
                <li key={item} className="py-[11px]">
                  {item}
                </li>
              ))}
            </ul>
            <Button variant={highlighted ? 'primary' : 'outline'} to="/#contacto">
              Probar {name}
            </Button>
          </Card>
        ))}
      </div>
      <p className="text-muted">Precios en pesos argentinos. La puesta en marcha no tiene costo.</p>
    </Section>
  )
}
