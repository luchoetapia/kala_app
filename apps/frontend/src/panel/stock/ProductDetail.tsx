import type { ProductView } from '@kala_app/shared'
import { Alert } from '../../common/components/Alert.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatNumber } from '../../common/helpers/format.ts'
import { FactList } from '../components/FactList.tsx'
import { costLabel, minLabel, stockLabel, trackingLabel } from './stockLabels.ts'
import { useProduct } from './useStock.ts'

type Props = {
  product: ProductView
  onClose: () => void
  /** Sin esto la ficha es solo para mirar. */
  onEdit?: (product: ProductView) => void
}

/** Por qué hay que prestarle atención. */
function warning(product: ProductView) {
  if (product.stock < 0 || product.openCount < 0) {
    return 'Se usó más de lo que hay anotado. Puede faltar cargar una compra.'
  }
  return product.isLow && product.isActive ? `Para reponer: te quedan ${stockLabel(product)}.` : null
}

export function ProductDetail({ product: listed, onClose, onEdit }: Props) {
  const { data: product = listed } = useProduct(listed)
  const { name, tracking, stock, openCount, stockMin, lastUnitCost, isActive } = product
  const notice = warning(product)

  const facts = [
    ...(tracking === 'container'
      ? [
          ['Nuevos', formatNumber(stock)],
          ['Empezados', formatNumber(openCount)],
        ]
      : [['Quedan', stockLabel(product)]]),
    ...(stockMin === null ? [] : [['Avisa cuando quedan', minLabel(product, stockMin)]]),
    ...(lastUnitCost === null ? [] : [['Último costo', costLabel(product, lastUnitCost)]]),
  ]

  return (
    <Modal title={name} brand subtitle={`${trackingLabel(product)}${isActive ? '' : ' · Inactivo'}`} onClose={onClose}>
      <ModalBody>
        {notice && (
          <Alert level="warning" tinted>
            {notice}
          </Alert>
        )}
        <FactList facts={facts} />
      </ModalBody>
      <ModalFooter>
        {onEdit ? (
          <Button variant="subtle" onClick={() => onEdit(product)}>
            Editar
          </Button>
        ) : (
          <Button onClick={onClose}>Listo</Button>
        )}
      </ModalFooter>
    </Modal>
  )
}
