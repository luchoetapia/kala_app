import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AlertList } from './common/components/AlertList.tsx'
import { FaqPage } from './landing/FaqPage.tsx'
import { HomePage } from './landing/HomePage.tsx'
import { LandingLayout } from './landing/LandingLayout.tsx'

const router = createBrowserRouter([
  {
    element: <LandingLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/preguntas-frecuentes', element: <FaqPage /> },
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
