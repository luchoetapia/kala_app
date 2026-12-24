import { useId } from 'react'
import { useNavigate } from 'react-router'
import { Avatar } from '../../common/components/Avatar.tsx'
import { Icon } from '../../common/components/Icon.tsx'
import { useSubmit } from '../../common/helpers/useSubmit.ts'
import { apiService } from '../../common/services/apiService.ts'
import { usePanel } from '../usePanel.ts'

/** Va al pie del menú: la ventana se abre justo arriba. */
export function UserMenu({ collapsed }: { collapsed: boolean }) {
  const id = useId()
  const navigate = useNavigate()
  const { user } = usePanel()

  const { sending, onSubmit } = useSubmit(async () => {
    await apiService.post('/api/auth/sign-out', {})
    await navigate('/ingresar')
  })

  return (
    <div className="border-t border-current/15 px-[15px] py-2.5">
      <button
        type="button"
        popoverTarget={id}
        aria-label={`Menú de ${user.name}`}
        title={collapsed ? user.name : undefined}
        className="flex h-13 w-full cursor-pointer items-center gap-3 overflow-hidden rounded-xl px-1.5 text-left transition-colors hover:bg-current/8 focus-visible:outline-current"
      >
        <Avatar name={user.name.trim().split(/\s+/)[0]} size="sm" />
        <span
          className={`min-w-0 flex-1 truncate font-semibold transition-opacity duration-200 motion-reduce:transition-none ${collapsed ? 'opacity-0' : ''}`}
        >
          {user.name}
        </span>
        <Icon name="chevrons" className="size-5" />
      </button>
      <div
        id={id}
        popover="auto"
        className="surface-white fixed inset-auto bottom-[80px] left-4 m-0 w-60 translate-y-2 rounded-2xl border border-line p-2 opacity-0 shadow-lg transition-[opacity,translate,display,overlay] transition-discrete duration-200 open:translate-y-0 open:opacity-100 motion-reduce:transition-none starting:open:translate-y-2 starting:open:opacity-0"
      >
        <p className="truncate px-3 pt-1.5 pb-2.5 text-[15px] text-gray">{user.email}</p>
        <form onSubmit={onSubmit}>
          <button
            type="submit"
            disabled={sending}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 font-semibold transition-colors not-disabled:hover:bg-hover not-disabled:hover:text-on-hover disabled:opacity-50"
          >
            <Icon name="logOut" className="size-5" />
            {sending ? 'Cerrando…' : 'Cerrar sesión'}
          </button>
        </form>
      </div>
    </div>
  )
}
