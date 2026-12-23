import { type CSSProperties, useState } from 'react'
import { Avatar } from '../../common/components/Avatar.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Card } from '../../common/components/Card.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Section } from './Section.tsx'

const DARK = { '--on-business': 'var(--color-white)' }
// Un color claro no se distingue del blanco: el borde va en tinta.
const LIGHT = { '--on-business': 'var(--color-ink)', '--business-edge': 'var(--color-ink)' }

const businesses = [
  {
    category: 'Uñas',
    name: 'Estudio Malva',
    service: 'Semipermanente, 60 min',
    colors: { '--business': '#8e2f5c', ...DARK },
    clients: ['Ana Paz, kapping', 'Mora Díaz, semipermanente', 'Inés Luna, esculpidas', 'Paula Sosa, semipermanente'],
  },
  {
    category: 'Barbería',
    name: 'Barbería Norte',
    service: 'Corte y barba, 45 min',
    colors: { '--business': '#1e4d3b', ...DARK },
    clients: ['Tomás Gil, corte', 'Bruno Sáez, corte y barba', 'Leo Paz, barba', 'Nico Vega, corte'],
  },
  {
    category: 'Tatuajes',
    name: 'Tinta Brava',
    service: 'Sesión de tatuaje, 120 min',
    colors: { '--business': '#f2c230', ...LIGHT },
    clients: ['Juli Soto, boceto', 'Fran Díaz, sesión 2 de 3', 'Meli Ríos, retoque', 'Santi Luna, sesión 1 de 2'],
  },
  {
    category: 'Spa',
    name: 'Spa Laguna',
    service: 'Masaje relajante, 50 min',
    colors: { '--business': '#bfd9e6', ...LIGHT },
    clients: ['Carla Ríos, masaje relajante', 'Lucía Vega, facial', 'Ana Paz, piedras calientes', 'Pablo Gil, masaje'],
  },
]

const slots = [
  { time: '09:00', status: 'Completado', look: 'border-line bg-line' },
  { time: '10:30', status: 'Confirmado', look: 'border-brand-edge bg-brand text-on-brand' },
  { time: '12:00', status: 'Pendiente', look: 'border-dashed border-gray' },
  { time: '15:00', status: 'Confirmado', look: 'border-brand-edge bg-brand text-on-brand' },
]

const days = ['Lun 4', 'Mar 5', 'Mié 6', 'Jue 7']
const times = ['09:00', '10:30', '11:15', '14:00', '15:30', '17:45']

export function BusinessColors() {
  const [selected, setSelected] = useState(businesses[0])
  const { name, service, clients, colors } = selected

  return (
    <Section surface="business" spacing="sm" style={colors as CSSProperties}>
      <div className="flex flex-wrap items-end justify-between gap-x-18 gap-y-7 pb-9 lg:pb-14">
        <div className="flex max-w-[600px] flex-col gap-5">
          <Heading as="h2" size="lg">
            Tu negocio, tus colores.
          </Heading>
          <p className="max-w-[46ch] text-xl leading-normal">
            Elegís tu color y subís tu logo. Los ve tu equipo cuando trabaja y tus clientes cuando reservan, sin crear una
            cuenta.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <div role="group" aria-label="Ver el ejemplo de otro negocio" className="flex flex-wrap gap-1.5">
            {businesses.map((business) => (
              <Button
                key={business.category}
                size="sm"
                variant={business === selected ? 'primary' : 'outline'}
                aria-pressed={business === selected}
                onClick={() => setSelected(business)}
              >
                {business.category}
              </Button>
            ))}
          </div>
          <small className="text-[15px]">Son ejemplos, no negocios reales.</small>
        </div>
      </div>

      <div className="grid gap-x-6 gap-y-9 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex flex-col gap-3.5">
          <h3 className="text-[19px] font-semibold">El panel donde trabajás</h3>
          <Card padding="none" className="flex-1">
            {/* inert: es una muestra, no se usa. */}
            <div inert className="grid h-full sm:grid-cols-[164px_minmax(0,1fr)]">
              <div className="surface-mist flex flex-col gap-5 px-4 py-6">
                <div className="flex items-center gap-2.5 px-1 leading-tight font-semibold">
                  <Avatar name={name} size="sm" />
                  {name}
                </div>
                <ul className="grid grid-cols-3 gap-1 sm:grid-cols-1">
                  {['Agenda', 'Clientes', 'Trabajos', 'Caja', 'Insumos'].map((item, i) => (
                    <li
                      key={item}
                      className={`flex min-h-[42px] items-center rounded-[10px] px-3 ${i ? 'text-muted' : 'bg-brand font-semibold text-on-brand'}`}
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-5 p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[23px] font-semibold tracking-[-0.02em]">Martes 5</p>
                  <Button size="sm">Nuevo turno</Button>
                </div>
                <ul className="flex flex-col gap-2">
                  {slots.map(({ time, status, look }, i) => (
                    <li key={time} className="flex items-center gap-3">
                      <span className="w-[46px] flex-none text-[15px] text-gray tabular-nums">{time}</span>
                      <span
                        className={`flex flex-1 flex-wrap justify-between gap-x-3 rounded-[10px] border px-3.5 py-2.5 leading-snug ${look}`}
                      >
                        {clients[i]}
                        <span className="text-[15px]">{status}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-3.5">
          <h3 className="text-[19px] font-semibold">La página donde te reservan</h3>
          <Card className="flex-1">
            <div inert className="flex flex-col gap-5">
              <div className="flex items-center gap-3.5">
                <Avatar name={name} />
                <div>
                  <p className="text-[23px] leading-tight font-semibold tracking-[-0.02em]">{name}</p>
                  <p className="text-gray">{service}</p>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {days.map((day, i) => (
                  <Button key={day} size="sm" variant={i === 1 ? 'primary' : 'subtle'} className="py-2 text-center">
                    {day}
                  </Button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 tabular-nums">
                {times.map((time, i) => (
                  <Button key={time} size="sm" variant={i === 1 ? 'primary' : 'subtle'}>
                    {time}
                  </Button>
                ))}
              </div>
              <Button size="lg">Reservar mar 5, 10:30</Button>
            </div>
          </Card>
        </div>
      </div>
    </Section>
  )
}
