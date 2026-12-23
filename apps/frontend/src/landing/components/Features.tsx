import type { ReactNode } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Card } from '../../common/components/Card.tsx'
import { ChatBubble } from '../../common/components/ChatBubble.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { formatMoney } from '../../common/helpers/format.ts'
import { Section } from './Section.tsx'

const work = [
  { label: 'Fotos', value: 'Antes y después' },
  { label: 'Fórmula', value: '7.1 con 20 volúmenes, 35 minutos' },
  { label: 'Usaste', value: '1 tintura 7.1', note: 'Quedan 2', noteColor: 'text-warning' },
  { label: 'Cobro', value: formatMoney(55000), note: 'Cobrado', noteColor: 'text-success' },
]

type FeatureProps = { title: string; text: string; children: ReactNode; reversed?: boolean }

function Feature({ title, text, children, reversed = false }: FeatureProps) {
  return (
    <div className="grid items-center gap-x-20 gap-y-9 lg:grid-cols-2">
      <div className={`flex flex-col gap-3.5 ${reversed ? 'lg:order-last' : ''}`}>
        <Heading as="h2" size="md">
          {title}
        </Heading>
        <p className="max-w-[46ch] text-lg leading-normal text-muted">{text}</p>
      </div>
      {children}
    </div>
  )
}

export function Features() {
  return (
    <Section>
      <div className="flex flex-col gap-18 lg:gap-28">
        <Feature
          title="El recordatorio sale solo, desde tu número."
          text="Conectás el WhatsApp Business que ya usás y seguís atendiendo desde el celular, como siempre. Cala avisa el día antes, y vos dejás de escribir uno por uno."
        >
          <div className="flex flex-col gap-3">
            <ChatBubble direction="sent" size="lg">
              Hola, Carla. Te recordamos que mañana a las 10:30 tenés turno para color y corte. ¡Te esperamos!
            </ChatBubble>
            <ChatBubble direction="received" size="lg">
              Confirmo, ¡gracias!
            </ChatBubble>
          </div>
        </Feature>

        <Feature
          reversed
          title="Cada trabajo queda guardado, con foto y detalle."
          text="Cuando el cliente vuelve, sabés qué le hiciste, con qué y cuánto pagó. Anotás lo que usaste y el stock se actualiza."
        >
          <Card surface="outline">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-4">
              <p className="text-[23px] font-semibold tracking-[-0.02em]">Carla Ríos</p>
              <p className="text-gray">Color y corte, 6 de enero</p>
            </div>
            <dl className="text-[17px]">
              {work.map(({ label, value, note, noteColor }) => (
                <div key={label} className="flex gap-4 border-t border-divider py-3 last:pb-0">
                  <dt className="w-23 flex-none text-gray">{label}</dt>
                  <dd>
                    {value} {note && <span className={`ml-1 font-semibold ${noteColor}`}>{note}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </Feature>

        <Feature
          title="Pedile a Cala que lo haga."
          text="El chat con IA busca en tus datos y también carga turnos, cobros y compras. Antes de guardar, siempre te pide confirmación. Si ya usás Claude o ChatGPT, podés conectarlos a Cala."
        >
          <Card surface="mist">
            <div inert className="flex flex-col gap-3.5">
              <ChatBubble direction="sent">Agendá a Mora el viernes a las 15 para semi</ChatBubble>
              <ChatBubble direction="received">
                <p>Martina está libre. ¿Lo cargo?</p>
                <p className="font-semibold">Mora Díaz, viernes 8 a las 15:00</p>
                <p>Semipermanente, 60 minutos</p>
                <Button size="sm" className="mt-3.5 mb-1">
                  Confirmar turno
                </Button>
              </ChatBubble>
            </div>
          </Card>
        </Feature>
      </div>
    </Section>
  )
}
