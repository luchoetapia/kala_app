import type { Ref } from 'react'
import { Link } from 'react-router'
import { Checkbox } from '../../common/components/Checkbox.tsx'

export function TermsCheckbox({ ref }: { ref?: Ref<HTMLInputElement> }) {
  return (
    <Checkbox ref={ref} required>
      Leí y acepto los{' '}
      <Link to="/terminos-y-condiciones" target="_blank" className="underline underline-offset-4">
        términos y condiciones
      </Link>
    </Checkbox>
  )
}
