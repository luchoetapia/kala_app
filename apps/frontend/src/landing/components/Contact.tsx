import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { CONTACTS, WHATSAPP_URL } from '../contact.ts'
import { Section } from './Section.tsx'

export function Contact() {
  return (
    <Section id="contacto" surface="ink">
      <div className="grid items-end gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,408px)]">
        <div className="flex flex-col items-start gap-7">
          <Heading as="h2" size="xl">
            Probá Cala en tu negocio.
          </Heading>
          <p className="max-w-[44ch] text-[clamp(19px,1.7vw,22px)] leading-[1.45] text-muted">
            Contanos qué hacés y cómo te organizás hoy. Te ayudamos a dejarla lista con tus servicios, tus horarios y tus
            colores.
          </p>
          <Button size="lg" to={WHATSAPP_URL}>
            Escribinos por WhatsApp
          </Button>
        </div>
        <dl className="divide-y divide-divider border-y border-divider text-lg">
          {CONTACTS.map(({ label, value, url }) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-5">
              <dt className="text-muted">{label}</dt>
              <dd>
                <a href={url} className="flex min-h-15 items-center font-semibold underline-offset-4 hover:underline">
                  {value}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  )
}
