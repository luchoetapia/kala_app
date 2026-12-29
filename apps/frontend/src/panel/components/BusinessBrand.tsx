import iconOnDark from '../../assets/iconOnDark.svg'
import iconOnLight from '../../assets/iconOnLight.svg'
import { Avatar } from '../../common/components/Avatar.tsx'
import { CALA_COLORS, isDark } from '../../common/helpers/color.ts'
import { usePanel } from '../usePanel.ts'

/** El logo completo; comprimido, el chico o la inicial. Sin completo, el chico o el de Cala, con el nombre al lado. */
export function BusinessBrand({ collapsed = false }: { collapsed?: boolean }) {
  const { name, logo, logoSmall, secondaryColor } = usePanel().business

  // Achicado al ancho del menú comprimido, el completo no se lee.
  if (logo && collapsed && !logoSmall) return <Avatar name={name} size="sm" />
  if (logo && !collapsed) return <img src={logo} alt={name} className="h-10 max-w-full min-w-0 object-contain object-left" />

  return (
    <>
      <img
        src={logoSmall ?? (isDark(secondaryColor ?? CALA_COLORS.secondary) ? iconOnDark : iconOnLight)}
        alt={logoSmall ? '' : 'Cala'}
        className="size-10 flex-none object-contain"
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
