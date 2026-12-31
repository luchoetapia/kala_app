import type { ReactNode } from 'react'

const icons = {
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="2" />
      <path d="M4 10.5h16M8.5 3v4M15.5 3v4" />
    </>
  ),
  work: (
    <>
      <rect x="5" y="5" width="14" height="16" rx="2" />
      <path d="M9 3h6v4H9zM8.5 14l2.5 2.5 4.5-5" />
    </>
  ),
  box: <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />,
  receipt: <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9.5 8.5h5M9.5 12.5h5" />,
  clients: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2 .9 3 2.9 3 5.5" />
    </>
  ),
  badge: (
    <>
      <rect x="4" y="6" width="16" height="15" rx="2" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M8 18c.5-1.8 2-2.7 4-2.7s3.5.9 4 2.7M9.5 6V3h5v3" />
    </>
  ),
  tag: <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H12l8.5 8.5-8 8L4 12zM8.5 8.5v.01" />,
  edit: <path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L20 20" />
    </>
  ),
  logOut: <path d="M14 4H5v16h9M10 12h11M17.5 8.5L21 12l-3.5 3.5" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" />,
  camera: (
    <>
      <path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  exclamation: <path d="M12 5v8M12 18.5v.01" />,
  chat: <path d="M4 20l1.3-4.2A8 8 0 1 1 8.5 19z" />,
  mail: (
    <>
      <rect x="4" y="5.5" width="16" height="13" rx="1.5" />
      <path d="M4.5 7l7.5 6 7.5-6" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="1.5" />
      <path d="M5 15.5A1 1 0 0 1 4.5 14.6V6A1.5 1.5 0 0 1 6 4.5h8.6a1 1 0 0 1 .9.5" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  arrowUp: <path d="M12 19V5.5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 5v13.5M6 13l6 6 6-6" />,
  download: <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevronLeft: <path d="M14.5 6l-6 6 6 6" />,
  chevronRight: <path d="M9.5 6l6 6-6 6" />,
  chevronDown: <path d="M6 9.5l6 6 6-6" />,
  chevronsLeft: <path d="M11.5 6l-6 6 6 6M18.5 6l-6 6 6 6" />,
  chevronsRight: <path d="M5.5 6l6 6-6 6M12.5 6l6 6-6 6" />,
  chevrons: <path d="M8 9.5l4-4 4 4M8 14.5l4 4 4-4" />,
  eye: (
    <>
      <path d="M2.5 12C4.5 8 8 5.5 12 5.5s7.5 2.5 9.5 6.5c-2 4-5.5 6.5-9.5 6.5S4.5 16 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeClosed: (
    <path d="M2.5 9.5c2 3.5 5.5 5.5 9.5 5.5s7.5-2 9.5-5.5M4.8 12.5 3 15M9 14.7 8.2 17.7M15 14.7l.8 3M19.2 12.5 21 15" />
  ),
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof icons

/** Decorativo: el texto o `aria-label` lo pone quien lo usa. */
export function Icon({ name, className = 'size-6' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`flex-none ${className}`}
    >
      {icons[name]}
    </svg>
  )
}
