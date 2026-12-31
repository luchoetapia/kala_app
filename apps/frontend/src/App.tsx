import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AcceptTermsPage } from './account/AcceptTermsPage.tsx'
import { BusinessPage } from './account/BusinessPage.tsx'
import { CheckEmailPage } from './account/CheckEmailPage.tsx'
import { LoadErrorPage } from './account/LoadErrorPage.tsx'
import { LoginPage } from './account/LoginPage.tsx'
import { NewPasswordPage } from './account/NewPasswordPage.tsx'
import { PlansPage } from './account/PlansPage.tsx'
import { RecoverPasswordPage } from './account/RecoverPasswordPage.tsx'
import { RegisterPage } from './account/RegisterPage.tsx'
import { businessLoader, guestLoader, setupLoader, termsLoader } from './account/session.ts'
import { AlertList } from './common/components/AlertList.tsx'
import { FaqPage } from './landing/FaqPage.tsx'
import { HomePage } from './landing/HomePage.tsx'
import { LandingLayout } from './landing/LandingLayout.tsx'
import { TermsPage } from './landing/TermsPage.tsx'
import { AppointmentsPage } from './panel/appointments/AppointmentsPage.tsx'
import { ClientsPage } from './panel/clients/ClientsPage.tsx'
import { ExpensesPage } from './panel/expenses/ExpensesPage.tsx'
import { PanelHomePage } from './panel/PanelHomePage.tsx'
import { PanelLayout } from './panel/PanelLayout.tsx'
import { ProfessionalsPage } from './panel/professionals/ProfessionalsPage.tsx'
import { SectionPage } from './panel/SectionPage.tsx'
import { SECTIONS } from './panel/sections.ts'
import { ServicesPage } from './panel/services/ServicesPage.tsx'
import { StockPage } from './panel/stock/StockPage.tsx'
import { WorksPage } from './panel/works/WorksPage.tsx'

// `apiService` avisa en cada intento fallido: reintentar solo repetiría el aviso.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

/** Las secciones que ya tienen su pantalla. */
const sectionPages: Record<string, ReactNode> = {
  '/panel/turnos': <AppointmentsPage />,
  '/panel/trabajos': <WorksPage />,
  '/panel/insumos': <StockPage />,
  '/panel/gastos': <ExpensesPage />,
  '/panel/clientes': <ClientsPage />,
  '/panel/servicios': <ServicesPage />,
  '/panel/profesionales': <ProfessionalsPage />,
}

const router = createBrowserRouter([
  {
    element: <LandingLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/preguntas-frecuentes', element: <FaqPage /> },
      { path: '/terminos-y-condiciones', element: <TermsPage /> },
    ],
  },
  {
    errorElement: <LoadErrorPage />,
    // Mientras se consulta la sesión, al abrir la página.
    hydrateFallbackElement: <p className="p-6 text-gray">Cargando…</p>,
    children: [
      { path: '/ingresar', loader: guestLoader, element: <LoginPage /> },
      { path: '/registro', loader: guestLoader, element: <RegisterPage /> },
      { path: '/revisa-tu-email', element: <CheckEmailPage /> },
      { path: '/recuperar-clave', element: <RecoverPasswordPage /> },
      { path: '/nueva-clave', element: <NewPasswordPage /> },
      { path: '/aceptar-terminos', loader: termsLoader, element: <AcceptTermsPage /> },
      { path: '/configurar-negocio', loader: setupLoader, element: <BusinessPage /> },
      { path: '/planes', loader: businessLoader, element: <PlansPage /> },
      {
        id: 'panel',
        path: '/panel',
        loader: businessLoader,
        element: <PanelLayout />,
        children: [
          { index: true, element: <PanelHomePage /> },
          ...SECTIONS.slice(1).map((section) => ({
            path: section.path,
            element: sectionPages[section.path] ?? <SectionPage section={section} />,
          })),
          { path: '*', element: <Navigate to="/panel" replace /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <AlertList />
    </QueryClientProvider>
  )
}

export default App
