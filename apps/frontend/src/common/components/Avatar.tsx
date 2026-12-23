const sizes = {
  sm: 'size-[38px] text-lg',
  md: 'size-[54px] text-2xl',
}

type Props = {
  /** Se muestra la inicial de la última palabra: Estudio Malva, M. */
  name: string
  size?: keyof typeof sizes
}

export function Avatar({ name, size = 'md' }: Props) {
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full bg-brand font-bold text-on-brand ${sizes[size]}`}
    >
      {name.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase()}
    </span>
  )
}
