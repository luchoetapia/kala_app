import { Heading } from '../common/components/Heading.tsx'
import { Section } from './components/Section.tsx'

export function TermsPage() {
  return (
    <>
      <title>Términos y condiciones | Cala Agenda</title>
      <Section surface="ink" spacing="sm">
        <Heading as="h1" size="xl">
          Términos y condiciones
        </Heading>
      </Section>
      <Section spacing="sm">
        <p className="max-w-[70ch] text-lg leading-relaxed">[TUS TÉRMINOS Y CONDICIONES]</p>
      </Section>
    </>
  )
}
