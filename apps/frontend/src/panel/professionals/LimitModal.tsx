import type { ReactNode } from 'react'
import { Button } from '../../common/components/Button.tsx'
import { Heading } from '../../common/components/Heading.tsx'
import { Modal, ModalBody } from '../../common/components/Modal.tsx'
import { formatMoney } from '../../common/helpers/format.ts'
import { PLANS } from '../../common/plans.ts'
import { usePanel } from '../usePanel.ts'

type Props = {
  limit: number
  /** Qué se quería hacer: Para agregar otro, para activar a Ana. */
  goal: string
  onClose: () => void
}

/** Sin lugar para otro profesional activo: cómo sumar uno. */
export function LimitModal({ limit, goal, onClose }: Props) {
  const isBasic = usePanel().active.plan?.key === 'esencial'
  const pro = PLANS.find(({ name }) => name === 'Pro')!

  return (
    <Modal title={limit === 1 ? 'Ya usás tu único lugar' : `Ya usás tus ${limit} lugares`} size="lg" onClose={onClose}>
      <ModalBody>
        <p className="text-[17px] text-muted">
          {goal}, {isBasic ? 'subí de plan o comprá un lugar más.' : 'comprá un lugar más.'}
        </p>
        <ul className="border-b border-divider">
          {isBasic && (
            <Option title="Subir al plan Pro" price={`${formatMoney(pro.price)} por mes`}>
              Hasta 5 profesionales activos. También suma página de reservas, seña con Mercado Pago, 100 recordatorios por
              WhatsApp, comisiones y reportes.
            </Option>
          )}
          <Option title="Comprar un profesional extra">
            Seguís en tu plan con lugar para {limit + 1} profesionales activos.
          </Option>
        </ul>
        <p className="text-muted">Si alguien ya no atiende, podés desactivarlo desde su ficha. Los inactivos no ocupan lugar.</p>
      </ModalBody>
    </Modal>
  )
}

function Option({ title, price, children }: { title: string; price?: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3.5 border-t border-divider py-5.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Heading as="h3" size="sm">
          {title}
        </Heading>
        {price && <span className="font-semibold tabular-nums">{price}</span>}
      </div>
      <p className="text-muted">{children}</p>
      {/* Se habilita cuando se puedan cobrar los planes. */}
      <Button variant="outline" disabled>
        Próximamente
      </Button>
    </li>
  )
}
