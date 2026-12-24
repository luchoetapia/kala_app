import iconOnDark from '../../assets/iconOnDark.svg'
import iconOnLight from '../../assets/iconOnLight.svg'
import { CALA_COLORS, isDark } from '../../common/helpers/color.ts'
import { usePanel } from '../usePanel.ts'

/** El logo del negocio o, mientras no tenga, el de Cala con su nombre. */
export function BusinessBrand({ collapsed = false }: { collapsed?: boolean }) {
  const { name, logo, secondaryColor } = usePanel().business

  if (logo) return <img src={logo} alt={name} className="h-10 max-w-full min-w-0 object-contain object-left" />

  return (
    <>
      <img
        src={isDark(secondaryColor ?? CALA_COLORS.secondary) ? iconOnDark : iconOnLight}
        alt="Cala"
        className="size-10 flex-none"
      />
      <span
        title={name}
        className={`line-clamp-2 min-w-0 flex-1 leading-tight font-semibold wrap-anywhere transition-opacity duration-200 motion-reduce:transition-none ${collapsed ? 'opacity-0' : ''}`}
      >
        {name}
      </span>
    </>
  )
}
