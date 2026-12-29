import { createProfessionalSchema, type ProfessionalAccess, updateProfessionalSchema } from '@kala_app/shared'
import { useState } from 'react'
import { Avatar } from '../../common/components/Avatar.tsx'
import { Button } from '../../common/components/Button.tsx'
import { Checkbox } from '../../common/components/Checkbox.tsx'
import { type ImageChange, ImageField } from '../../common/components/ImageField.tsx'
import { Input } from '../../common/components/Input.tsx'
import { Modal, ModalBody, ModalFooter } from '../../common/components/Modal.tsx'
import { formatDecimal } from '../../common/helpers/format.ts'
import { useFieldErrors } from '../../common/helpers/useFieldErrors.ts'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { alertService } from '../../common/services/alertService.ts'
import { ApiError } from '../../common/services/apiService.ts'
import { LoadState } from '../components/LoadState.tsx'
import { usePanel } from '../usePanel.ts'
import { ScheduleFields } from './ScheduleFields.tsx'
import { isLimitError, type ProfessionalProfile, useProfessional, useSaveProfessional } from './useProfessionals.ts'
import { userLabel } from './userLabel.ts'

const MESSAGES = {
  name: 'Escribí el nombre del profesional.',
  commissionPct: 'Poné un número entre 0 y 100, con hasta dos decimales.',
  email: 'Escribí un email válido, como nombre@correo.com.',
}

type FieldsProps = {
  /** Quien usa la app todavía no es profesional: puede cargarse a sí misma. */
  canBeMe: boolean
  /** Arranca con "Soy yo" marcado. */
  asMe?: boolean
  onClose: () => void
  /** Al crear sin lugar en el plan. */
  onLimit: (max: number) => void
}

/** Con `id` lo edita, y primero trae la ficha; sin él, crea uno. */
export function ProfessionalForm({ id, ...props }: FieldsProps & { id?: string }) {
  return (
    <Modal title={id ? 'Editar profesional' : 'Nuevo profesional'} size="lg" onClose={props.onClose}>
      {id ? <EditFields id={id} {...props} /> : <Fields {...props} />}
    </Modal>
  )
}

function EditFields({ id, ...props }: FieldsProps & { id: string }) {
  const { data, isError, refetch } = useProfessional(id)
  if (data) return <Fields professional={data} {...props} />
  return (
    <ModalBody>
      <LoadState failed={isError} message="No pudimos cargar sus datos." onRetry={refetch} />
    </ModalBody>
  )
}

function Fields({ professional, canBeMe, asMe = false, onClose, onLimit }: FieldsProps & { professional?: ProfessionalProfile }) {
  const { user, active, business } = usePanel()
  const withCommissions = active.access.features.includes('commissions')
  const { create, update, setPhoto } = useSaveProfessional()
  const { error, showErrors, formProps } = useFieldErrors(MESSAGES)
  const [name, setName] = useState(professional?.name ?? (asMe ? user.name : ''))
  const [photo, setPhotoChange] = useState<ImageChange>()
  const [isMe, setIsMe] = useState(asMe)
  const [withUser, setWithUser] = useState(false)
  const [slots, setSlots] = useState(professional?.schedule ?? [])
  const [submitted, setSubmitted] = useState(false)

  function toggleMe(checked: boolean) {
    setIsMe(checked)
    if (checked && !name.trim()) setName(user.name)
    if (!checked && name === user.name) setName('')
  }

  function access({ email }: Record<string, string>): ProfessionalAccess | undefined {
    if (isMe) return { type: 'me' }
    return withUser ? { type: 'email', email } : undefined
  }

  const { sending, onSubmit } = useSubmit(async (fields) => {
    const commission = fields.commissionPct?.trim().replace(',', '.')
    const values = {
      name,
      phone: fields.phone.trim() || null,
      schedule: slots,
      access: access(fields),
    }
    const commissionPct = commission ? Number(commission) : null
    // Sin comisiones en el plan no se preguntan: al editar, queda la que tenía.
    const result = professional
      ? updateProfessionalSchema.safeParse(withCommissions ? { ...values, commissionPct } : values)
      : createProfessionalSchema.safeParse({ ...values, commissionPct })
    if (!result.success) {
      setSubmitted(true)
      return showErrors(result.error.issues)
    }

    let id = professional?.id
    try {
      if (id) await update(id, result.data, 'Guardamos los cambios.')
      else id = (await create(result.data as Parameters<typeof create>[0], successMessage(result.data.name!))).id
    } catch (error) {
      if (isLimitError(error)) onLimit(error.details.max)
      throw error
    }
    if (photo !== undefined) await savePhoto(id, photo && photo.blob)
    onClose()
  })

  /** Los datos ya están: con un error se cierra igual, para que no lo creen dos veces. */
  async function savePhoto(id: string, change: Blob | null) {
    try {
      await setPhoto(id, change)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      alertService.warning('Guardamos los datos, pero no la foto. Editá el profesional para cambiarla.')
    }
  }

  function successMessage(saved: string) {
    if (isMe) return `Ya sos profesional de ${business.name}.`
    return withUser ? `Creaste a ${saved} y le mandamos la invitación.` : `Creaste a ${saved}.`
  }

  const hasUser = !!professional?.user
  const submitLabel = professional ? 'Guardar cambios' : withUser && !isMe ? 'Crear y enviar invitación' : 'Crear profesional'

  return (
    <form {...formProps} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <ModalBody>
        {canBeMe && !hasUser && (
          <Checkbox
            boxed
            checked={isMe}
            onChange={(event) => toggleMe(event.target.checked)}
            description="Usa tu usuario actual y conservás todos tus permisos."
          >
            Soy yo
          </Checkbox>
        )}
        <ImageField
          label="Foto"
          optional
          current={professional?.photoUrl ?? null}
          change={photo}
          onChange={setPhotoChange}
          resize={{ max: 512, type: 'image/jpeg' }}
          preview={(src) => <Avatar name={name} variant="person" src={src} />}
        />
        <Input
          label="Nombre"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          autoComplete="off"
          error={error('name')}
        />
        <div className={`grid gap-x-4 gap-y-5 ${withCommissions ? 'sm:grid-cols-2' : ''}`}>
          <Input
            label="Teléfono"
            optional
            type="tel"
            name="phone"
            defaultValue={professional?.phone ?? ''}
            maxLength={30}
            autoComplete="off"
          />
          {withCommissions && (
            <Input
              label="Comisión"
              optional
              name="commissionPct"
              end="%"
              defaultValue={professional?.commissionPct == null ? '' : formatDecimal(professional.commissionPct)}
              inputMode="decimal"
              autoComplete="off"
              error={error('commissionPct')}
            />
          )}
        </div>
        <ScheduleFields slots={slots} onChange={setSlots} showErrors={submitted} />
        {!hasUser && !isMe && (
          <div className="surface-mist flex flex-col gap-4 rounded-[14px] p-4.5">
            <Checkbox
              toggle
              checked={withUser}
              onChange={(event) => setWithUser(event.target.checked)}
              description="Para que entre a Cala y vea su propia agenda."
            >
              Crear un usuario para el profesional
            </Checkbox>
            {withUser && (
              <Input
                label="Email"
                type="email"
                name="email"
                maxLength={120}
                autoComplete="off"
                error={error('email')}
                help="Le mandamos una invitación para que elija su contraseña."
              />
            )}
          </div>
        )}
        {professional && hasUser && (
          <div className="surface-mist rounded-[14px] p-4.5 wrap-anywhere">
            <p className="text-[17px] font-semibold">Usuario</p>
            <p className="text-muted">{userLabel(professional.user)}</p>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="subtle" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={sending}>
          {sending ? 'Guardando…' : submitLabel}
        </Button>
      </ModalFooter>
    </form>
  )
}
