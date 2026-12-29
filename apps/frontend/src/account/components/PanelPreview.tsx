import { Avatar } from '../../common/components/Avatar.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Card } from '../../common/components/Card.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { businessColors, menuColors } from '../../common/helpers/color.ts'

const slots = [
  { text: '10:00, confirmado', look: 'border-brand-edge bg-brand text-on-brand' },
  { text: '11:30, pendiente', look: 'border-dashed border-gray' },
  { text: '16:00, confirmado', look: 'border-brand-edge bg-brand text-on-brand' },
]

function Slots({ count }: { count: number }) {
  return (
    <ul className="flex flex-col gap-2 text-[15px] leading-snug">
      {slots.slice(0, count).map(({ text, look }) => (
        <li key={text} className={`rounded-[10px] border px-3 py-2.5 ${look}`}>
          {text}
        </li>
      ))}
    </ul>
  )
}

type Props = { name: string; primary: string; secondary: string; logo?: string; logoSmall?: string }

/** Como `BusinessBrand` en el panel; sin logos, la inicial. */
function Brand({ name, logo, logoSmall }: Pick<Props, 'name' | 'logo' | 'logoSmall'>) {
  if (logo) return <img src={logo} alt={name} className="h-9.5 max-w-full min-w-0 object-contain object-left" />
  return logoSmall ? <img src={logoSmall} alt="" className="size-9.5 flex-none object-contain" /> : <Avatar name={name} size="sm" />
}

/** Muestra cómo queda el panel con los colores elegidos; el secundario es el fondo del menú. */
export function PanelPreview({ name, primary, secondary, logo, logoSmall }: Props) {
  return (
    <div style={businessColors(primary)} className="mx-auto flex max-w-[560px] flex-col gap-7 lg:sticky lg:top-10">
      <Heading as="h2" size="md">
        Así se va a ver
      </Heading>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">Tu panel</h3>
        <Card surface="outline" padding="none">
          {/* inert: es una muestra, no se usa. */}
          <div inert className="grid grid-cols-[136px_minmax(0,1fr)]">
            <div style={menuColors(secondary)} className="flex flex-col gap-3.5 px-3 py-4.5 text-sm">
              <div className="flex items-center gap-2 leading-tight font-semibold">
                <Brand name={name} logo={logo} logoSmall={logoSmall} />
                {!logo && <span className="min-w-0 wrap-anywhere">{name}</span>}
              </div>
              <ul className="flex flex-col gap-0.5">
                {['Turnos', 'Trabajos', 'Insumos', 'Clientes'].map((item, i) => (
                  <li
                    key={item}
                    className={`rounded-[9px] px-2.5 py-2 ${i ? '' : 'bg-brand font-semibold text-on-brand'}`}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3.5 p-4.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[19px] font-semibold tracking-[-0.02em]">Hoy</p>
                <Button size="sm">Nuevo turno</Button>
              </div>
              <Slots count={3} />
            </div>
          </div>
        </Card>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">En el celular</h3>
        <Card surface="outline" padding="none" className="w-full max-w-[280px]">
          <div inert>
            <div style={menuColors(secondary)} className="flex items-center justify-between gap-3 px-4 py-3.5 font-semibold">
              <Brand name={name} logo={logo} logoSmall={logoSmall} />
              Menú
            </div>
            <div className="flex flex-col gap-3 px-4 pt-4.5 pb-5">
              <p className="text-[19px] font-semibold tracking-[-0.02em]">Hoy</p>
              <Slots count={2} />
              <Button>Nuevo turno</Button>
            </div>
          </div>
        </Card>
      </section>
    </div>
  )
}
