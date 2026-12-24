import { Heading } from '../common/components/Heading.tsx'
import type { Section } from './sections.ts'
import { usePanel } from './usePanel.ts'

// Provisoria: cada sección la reemplaza por su pantalla.
export function SectionPage({ section }: { section: Section }) {
  const { business } = usePanel()

  return (
    <div className="flex flex-col gap-3">
      <title>{`${section.label} · ${business.name}`}</title>
      <Heading as="h1" size="md">
        {section.label}
      </Heading>
      <p className="text-lg text-muted">Estamos armando esta sección.</p>
    </div>
  )
}
