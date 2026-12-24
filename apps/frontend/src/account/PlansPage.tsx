import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { PlanCard } from '../common/components/PlanCard.tsx'
import { PLANS } from '../common/plans.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { HOME } from './session.ts'

export function PlansPage() {
  return (
    <AccountPage title="Elegí cómo empezar" width="xl">
      <div className="flex flex-col gap-3">
        <Heading as="h1" size="page">
          Elegí cómo empezar
        </Heading>
        <p className="text-[19px] text-muted">Probá Esencial gratis por 14 días.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const available = plan.name === 'Esencial'
          return (
            <PlanCard
              key={plan.name}
              plan={plan}
              surface={available ? 'ink' : 'outline'}
              offer={available ? '14 días gratis' : undefined}
            >
              {available ? (
                <Button size="lg" to={HOME}>
                  Empezar la prueba
                </Button>
              ) : (
                // Se habilita cuando se puedan cobrar los planes.
                <Button size="lg" variant="outline" disabled>
                  Próximamente
                </Button>
              )}
            </PlanCard>
          )
        })}
      </div>
      <p className="max-w-[76ch] text-muted">
        Precios en pesos argentinos. Si termina la prueba y no seguís, tus datos quedan guardados: podés entrar a verlos,
        pero no cargar nuevos.
      </p>
    </AccountPage>
  )
}
