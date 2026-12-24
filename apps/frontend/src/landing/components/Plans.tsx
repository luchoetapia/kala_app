import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { PlanCard } from '../../common/components/PlanCard.tsx'
import { PLANS } from '../../common/plans.ts'
import { Section } from './Section.tsx'

export function Plans() {
  return (
    <Section id="planes" surface="mist">
      <Heading as="h2" size="lg">
        Elegí tu plan.
      </Heading>
      <div className="grid gap-4 py-8 lg:grid-cols-3 lg:py-12">
        {PLANS.map((plan) => {
          const highlighted = plan.name === 'Pro'
          return (
            <PlanCard key={plan.name} plan={plan} surface={highlighted ? 'ink' : 'white'}>
              <Button variant={highlighted ? 'primary' : 'outline'} to="/#contacto">
                Probar {plan.name}
              </Button>
            </PlanCard>
          )
        })}
      </div>
      <p className="text-muted">Precios en pesos argentinos. La puesta en marcha no tiene costo.</p>
    </Section>
  )
}
