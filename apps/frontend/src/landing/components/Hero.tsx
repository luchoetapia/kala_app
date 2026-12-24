import { AppointmentList } from '../../common/components/AppointmentList.tsx'
import { Button } from '../../common/components/Button.tsx'
import { ChatBubble } from '../../common/components/ChatBubble.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Section } from './Section.tsx'

const appointments = [
  { time: '09:00', client: 'Martín Rey', service: 'Corte y barba', status: 'Confirmado' },
  { time: '10:30', client: 'Julieta Campos', service: 'Color y corte', status: 'Confirmado' },
  { time: '12:30', client: 'Ramiro Ferro', service: 'Limpieza facial', status: 'Seña paga' },
]

export function Hero() {
  return (
    <Section surface="ink" spacing="sm">
      <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,466px)] lg:gap-16">
        <div className="flex flex-col items-start gap-7">
          <Heading as="h1" size="xl">
            Dejá de buscar turnos en el chat.
          </Heading>
          <p className="max-w-[32ch] text-[clamp(19px,1.7vw,22px)] leading-[1.45] text-muted">
            Cala junta los turnos, los clientes, los insumos y la caja de tu negocio en un solo lugar.
          </p>
          <Button size="lg" to="/#contacto">
            Quiero probar Cala
          </Button>
        </div>
        <div className="flex flex-col gap-2.5">
          <ChatBubble direction="received">Hola! Tenés lugar mañana temprano?</ChatBubble>
          <ChatBubble direction="received" className="ml-[12%]">
            Mi turno era 10:30 u 11:30?
          </ChatBubble>
          <ChatBubble direction="received" className="ml-[4%]">
            Te transferí la seña, la viste?
          </ChatBubble>
          <AppointmentList title="Miércoles 6 de enero" appointments={appointments} className="mt-4" />
        </div>
      </div>
    </Section>
  )
}
