import { Heading } from '../../common/components/Heading.tsx'
import { Section } from './Section.tsx'

const problems = [
  {
    title: 'Los turnos, en el chat.',
    text: 'Para saber si tenés libre el jueves hay que leer veinte conversaciones. Y a veces se anotan dos personas a la misma hora.',
  },
  {
    title: 'La caja, en un cuaderno o un Excel.',
    text: 'Sabés cuánto cobraste hoy, pero no cuánto te quedó este mes ni quién te debe.',
  },
  {
    title: 'Los trabajos, en la galería del celular.',
    text: 'La foto está, en algún lado. El color que usaste esa vez, no.',
  },
  {
    title: 'Los insumos, en tu cabeza.',
    text: 'Te enterás de que se terminó la tintura con el cliente ya sentado.',
  },
]

export function Problem() {
  return (
    <Section>
      <Heading as="h2" size="lg" className="max-w-[15ch] pb-9 lg:pb-14">
        Hoy tu negocio está en cuatro lugares.
      </Heading>
      <ul className="divide-y divide-divider border-y border-divider">
        {problems.map(({ title, text }) => (
          <li key={title} className="grid items-baseline gap-x-10 gap-y-1.5 py-6 md:grid-cols-2">
            <Heading as="h3" size="md">
              {title}
            </Heading>
            <p className="text-lg leading-normal text-muted">{text}</p>
          </li>
        ))}
      </ul>
      <p className="max-w-[36ch] pt-8 text-[clamp(22px,2.2vw,28px)] leading-[1.35] font-medium tracking-[-0.015em]">
        Cala los une. Del turno salen el trabajo, el cobro y lo que usaste, sin cargar lo mismo dos veces.
      </p>
    </Section>
  )
}
