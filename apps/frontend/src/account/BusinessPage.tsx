import { INDUSTRIES, type Industry } from '@kala_app/shared'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../common/components/Button.tsx'
import { Checkbox } from '../common/components/Checkbox.tsx'
import { ColorPicker } from '../common/components/ColorPicker.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { type ImageChange, ImageField } from '../common/components/ImageField.tsx'
import { Input } from '../common/components/Input.tsx'
import { CALA_COLORS, menuColors } from '../common/helpers/color.ts'
import { useSubmit } from '../common/helpers/useSubmit.ts'
import { alertService } from '../common/services/alertService.ts'
import { ApiError, apiService } from '../common/services/apiService.ts'
import { AccountPage } from './components/AccountPage.tsx'
import { PanelPreview } from './components/PanelPreview.tsx'

const industryNames: Record<Industry, string> = {
  nails: 'Uñas',
  hairdressing: 'Peluquería',
  tattoos: 'Tatuajes',
  hair_removal: 'Depilación',
  spa: 'Spa',
  other: 'Otro',
}

const colorFields = [
  { key: 'primary', label: 'Color primario', use: 'Botones y lo que está elegido.' },
  { key: 'secondary', label: 'Color secundario', use: 'Fondo del menú.' },
] as const

const logoFields = [
  { kind: 'full', label: 'Logo completo', help: 'Con el nombre. Va arriba en el menú.', max: 800 },
  { kind: 'small', label: 'Logo chico', help: 'Solo el símbolo, cuadrado. Se ve con el menú comprimido.', max: 256 },
] as const
type Logos = Partial<Record<(typeof logoFields)[number]['kind'], ImageChange>>

/** El negocio ya está creado: con un error se sigue igual, porque crearlo de nuevo no se puede. */
async function uploadLogos(logos: Logos) {
  try {
    for (const [kind, logo] of Object.entries(logos)) {
      if (logo) await apiService.put(`/business/logos/${kind}`, logo.blob, { silent: true })
    }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    alertService.warning('Creamos tu negocio, pero no pudimos subir el logo.')
  }
}

export function BusinessPage() {
  const navigate = useNavigate()
  const industriesId = useId()
  const [name, setName] = useState('')
  const [industries, setIndustries] = useState<Industry[]>([])
  const [useCala, setUseCala] = useState(false)
  const [ownColors, setOwnColors] = useState(CALA_COLORS)
  const [editing, setEditing] = useState<keyof typeof ownColors | null>(null)
  const [logos, setLogos] = useState<Logos>({})
  const colors = useCala ? CALA_COLORS : ownColors

  const { sending, onSubmit } = useSubmit(async () => {
    await apiService.post('/api/auth/organization/create', {
      name: name.trim(),
      industries,
      primaryColor: useCala ? null : ownColors.primary,
      secondaryColor: useCala ? null : ownColors.secondary,
    })
    await uploadLogos(logos)
    await navigate('/planes', { replace: true })
  })

  const toggleIndustry = (industry: Industry) =>
    setIndustries(
      industries.includes(industry) ? industries.filter((i) => i !== industry) : [...industries, industry],
    )

  return (
    <AccountPage
      title="Configurá tu negocio"
      width="lg"
      asideLabel="Vista previa"
      asideSurface="mist"
      aside={<PanelPreview name={name.trim() || 'Tu negocio'} {...colors} logo={logos.full?.url} logoSmall={logos.small?.url} />}
    >
      <div className="flex flex-col gap-3">
        <Heading as="h1" size="page">
          Contanos de tu negocio
        </Heading>
        <p className="text-lg text-muted">Con esto ya podés empezar. Todo se puede cambiar después.</p>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-10">
        <div className="flex flex-col gap-6">
          <Input
            label="Nombre del negocio"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="organization"
            required
            pattern=".*\S.*"
            maxLength={80}
          />
          <div role="group" aria-labelledby={industriesId} className="flex flex-col gap-2.5">
            <p id={industriesId} className="font-semibold">
              ¿Qué hacés? Podés elegir más de uno
            </p>
            <div className="flex flex-wrap gap-2">
              {INDUSTRIES.map((industry) => {
                const selected = industries.includes(industry)
                return (
                  <Button
                    key={industry}
                    size="sm"
                    variant={selected ? 'primary' : 'subtle'}
                    aria-pressed={selected}
                    onClick={() => toggleIndustry(industry)}
                  >
                    {industryNames[industry]}
                  </Button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 border-t border-line pt-10">
          <div className="flex flex-col gap-2">
            <Heading as="h2" size="md">
              Personalización
            </Heading>
            <p className="text-[17px] text-muted">Tus colores y tu logo, en todo tu panel.</p>
          </div>
          <Checkbox
            boxed
            description="Elegís los tuyos cuando quieras, desde Configuración."
            checked={useCala}
            onChange={(event) => setUseCala(event.target.checked)}
          >
            Empezar con los colores de Cala
          </Checkbox>
          {!useCala && (
            <>
              <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                {colorFields.map(({ key, label, use }) => (
                  <div key={key} className="flex flex-col gap-2">
                    <p className="font-semibold">{label}</p>
                    <button
                      type="button"
                      aria-expanded={editing === key}
                      aria-label={`${label} ${ownColors[key]}, cambiar`}
                      onClick={() => setEditing(editing === key ? null : key)}
                      className={`flex h-13 cursor-pointer items-center gap-3.5 rounded-xl border pl-1.5 text-[17px] font-medium tabular-nums ${editing === key ? 'border-ink ring-1 ring-ink' : 'border-gray'}`}
                    >
                      <span
                        style={{ backgroundColor: ownColors[key] }}
                        className="size-[38px] rounded-lg border border-gray"
                      />
                      {ownColors[key]}
                    </button>
                    <p className="text-[15px] text-gray">{use}</p>
                  </div>
                ))}
              </div>
              {editing && (
                <ColorPicker
                  key={editing}
                  initial={ownColors[editing]}
                  onChange={(hex) => setOwnColors({ ...ownColors, [editing]: hex })}
                />
              )}
            </>
          )}
          <div className="flex flex-col gap-6">
            <p className="text-muted">
              Para los logos te recomendamos un PNG con fondo transparente, así se ven bien sobre el color del menú. También
              podés usar JPG o WebP.
            </p>
            {logoFields.map(({ kind, label, help, max }) => (
              <ImageField
                key={kind}
                label={label}
                optional
                help={help}
                current={null}
                change={logos[kind]}
                onChange={(change) => setLogos((current) => ({ ...current, [kind]: change }))}
                resize={{ max, type: 'image/webp' }}
                preview={(src) =>
                  src && (
                    // Sobre el fondo del menú, para notar acá si no se distingue.
                    <span style={menuColors(colors.secondary)} className="rounded-xl border border-gray p-2">
                      <img src={src} alt="" className="h-10 max-w-32 object-contain" />
                    </span>
                  )
                }
              />
            ))}
          </div>
        </div>

        <Button type="submit" size="lg" disabled={sending}>
          {sending ? 'Creando tu negocio…' : 'Crear mi negocio'}
        </Button>
      </form>
    </AccountPage>
  )
}
