const sizes = {
  sm: 'size-[38px]',
  md: 'size-[54px]',
}

const variants = {
  brand: { look: 'bg-brand font-bold text-on-brand', sm: 'text-lg', md: 'text-2xl' },
  person: { look: 'border border-line bg-hover font-semibold text-on-hover', sm: 'text-sm', md: 'text-lg' },
}

type Props = {
  name: string
  size?: keyof typeof sizes
  /** `brand` lleva la inicial de la última palabra: Estudio Malva, M. `person`, las dos primeras sobre el color secundario. */
  variant?: keyof typeof variants
  /** La foto; sin ella van las iniciales. */
  src?: string | null
}

export function Avatar({ name, size = 'md', variant = 'brand', src }: Props) {
  if (src) return <img src={src} alt="" className={`flex-none rounded-full border border-line object-cover ${sizes[size]}`} />

  const words = name.trim().split(/\s+/)
  const initials = (variant === 'person' ? words.slice(0, 2) : words.slice(-1)).map((word) => word.charAt(0)).join('')

  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full ${variants[variant].look} ${sizes[size]} ${variants[variant][size]}`}
    >
      {initials.toUpperCase()}
    </span>
  )
}
