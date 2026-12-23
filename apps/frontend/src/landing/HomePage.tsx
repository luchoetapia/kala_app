import { BusinessColors } from './components/BusinessColors.tsx'
import { Contact } from './components/Contact.tsx'
import { Features } from './components/Features.tsx'
import { Hero } from './components/Hero.tsx'
import { Plans } from './components/Plans.tsx'
import { Problem } from './components/Problem.tsx'

export function HomePage() {
  return (
    <>
      <title>Cala Agenda: turnos, clientes y caja en un solo lugar</title>
      <Hero />
      <Problem />
      <BusinessColors />
      <Features />
      <Plans />
      <Contact />
    </>
  )
}
