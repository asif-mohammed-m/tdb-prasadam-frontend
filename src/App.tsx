import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import { CartProvider } from './cart/CartProvider'
import { OrdersPage } from './pages/OrdersPage'
import { ShopPage } from './pages/ShopPage'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-orange-600 text-white' : 'text-stone-700 hover:bg-orange-100'}`

export default function App() {
  // Hash routing keeps the page, filters and paging in the URL without needing server rewrites.
  return (
    <HashRouter>
      <CartProvider>
        <div className="min-h-screen bg-orange-50/50">
          <header className="border-b border-orange-100 bg-white">
            <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
              <h1 className="text-xl font-bold text-stone-900">Prasadam Pre-Order</h1>
              <nav aria-label="Main" className="flex gap-2">
                <NavLink to="/" end className={navClass}>
                  Order prasadam
                </NavLink>
                <NavLink to="/orders" className={navClass}>
                  Staff: Orders
                </NavLink>
              </nav>
            </div>
          </header>
          <main className="mx-auto max-w-5xl px-4 py-8">
            <Routes>
              <Route path="/" element={<ShopPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </CartProvider>
    </HashRouter>
  )
}
