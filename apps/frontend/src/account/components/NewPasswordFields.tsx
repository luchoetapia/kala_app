import { useRef, useState } from 'react'
import { Input } from '../../common/components/Input.tsx'

const MIN_LENGTH = 8
const RULE = `Al menos ${MIN_LENGTH} caracteres.`
const MISMATCH = 'Las contraseñas no coinciden.'

/** La contraseña se envía como `password`; la confirmación solo se compara. */
export function NewPasswordFields({ label = 'Contraseña' }: { label?: string }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  // Los errores se muestran recién al salir de cada campo.
  const [checked, setChecked] = useState({ password: false, confirmation: false })
  const confirmationRef = useRef<HTMLInputElement>(null)

  // Con esto el formulario no es válido hasta que coincidan.
  const compare = (first: string, second: string) =>
    confirmationRef.current?.setCustomValidity(first === second ? '' : MISMATCH)

  return (
    <>
      <Input
        label={label}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={MIN_LENGTH}
        maxLength={128}
        help={RULE}
        error={checked.password && password.length < MIN_LENGTH ? RULE : undefined}
        value={password}
        onChange={(event) => {
          setPassword(event.target.value)
          compare(event.target.value, confirmation)
        }}
        onBlur={() => setChecked({ ...checked, password: password !== '' })}
      />
      <Input
        ref={confirmationRef}
        label="Confirmar contraseña"
        type="password"
        autoComplete="new-password"
        required
        // Siempre hay un renglón: si el error apareciera de golpe, correría lo de abajo y se perdería el clic.
        help="Escribila de nuevo."
        error={checked.confirmation && password !== confirmation ? MISMATCH : undefined}
        value={confirmation}
        onChange={(event) => {
          setConfirmation(event.target.value)
          compare(password, event.target.value)
        }}
        onBlur={() => setChecked({ ...checked, confirmation: confirmation !== '' })}
      />
    </>
  )
}
