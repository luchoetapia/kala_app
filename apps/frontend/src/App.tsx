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
import { PanelPage } from './panel/PanelPage.tsx'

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
      { path: '/panel', loader: businessLoader, element: <PanelPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

function App() {
  return (
    <>
      <RouterProvider router={router} />
      <AlertList />
    </>
  )
}

export default App
