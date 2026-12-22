import { useEffect, useRef, type ReactNode } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import { CartProvider } from './cart/CartProvider'
import { OrdersPage } from './pages/OrdersPage'
import { ShopPage } from './pages/ShopPage'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium ${isActive ? 'bg-orange-700 text-white' : 'text-stone-900 hover:bg-orange-100'}`

const TITLES: Record<string, string> = { '/': 'Order prasadam', '/orders': 'Staff orders' }

function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const width = pathname === '/orders' ? 'max-w-6xl' : 'max-w-5xl' // wide table needs room
  const firstRender = useRef(true)

  // Each screen gets its own title, and after navigating focus moves to the new content
  // so keyboard and screen reader users aren't left on the link they just used.
  useEffect(() => {
    document.title = `${TITLES[pathname] ?? 'Prasadam'} · Prasadam Pre-Order`
    if (firstRender.current) firstRender.current = false
    else main.current?.focus()
  }, [pathname])

  return (
    <div className="min-h-screen bg-orange-50">
      <button
        type="button"
        onClick={() => main.current?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-20 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-base focus:font-semibold focus:text-stone-900 focus:shadow-lg"
      >
        Skip to main content
      </button>
      <header className="border-b border-orange-200 bg-white">
        <div className={`mx-auto flex ${width} flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
          <p className="text-xl font-bold text-stone-900">Prasadam Pre-Order</p>
          <nav aria-label="Main" className="flex flex-wrap gap-2">
            <NavLink to="/" end className={navClass}>
              Order prasadam
            </NavLink>
            <NavLink to="/orders" className={navClass}>
              Staff: Orders
            </NavLink>
          </nav>
        </div>
      </header>
      <main ref={main} tabIndex={-1} className={`mx-auto ${width} px-4 pb-28 pt-6 outline-none md:pb-10`}>
        {children}
      </main>
    </div>
  )
}

export default function App() {
  // Hash routing keeps the page, filters and paging in the URL without needing server rewrites.
  return (
    <HashRouter>
      <CartProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<ShopPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </CartProvider>
    </HashRouter>
  )
}
