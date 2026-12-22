import { useEffect, useState } from 'react'
import type { Temple } from '../api'
import { useCart } from '../cart/useCart'
import { cartCount, cartTotal } from '../cart/cartState'
import { Cart } from '../components/Cart'
import { ItemsList } from '../components/ItemsList'
import { OrderConfirmation } from '../components/OrderConfirmation'
import { TemplePicker } from '../components/TemplePicker'
import { formatRupees } from '../lib/format'
import type { PlacedOrder } from '../lib/placedOrder'
import { buttonPrimary, card } from '../lib/ui'

export function ShopPage() {
  const [temple, setTemple] = useState<Temple | null>(null)
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null)
  const { cart } = useCart()
  const count = cartCount(cart)
  const [cartInView, setCartInView] = useState(false)

  // The "View cart" bar is only useful while the cart is off screen.
  useEffect(() => {
    const el = document.getElementById('cart')
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setCartInView(entry.isIntersecting), { threshold: 0.15 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [placedOrder])

  // On phones the cart sits below the items; this jumps there and moves keyboard focus with it.
  function goToCart() {
    const heading = document.getElementById('cart-heading')
    heading?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    heading?.focus({ preventScroll: true })
  }

  return (
    <>
    <div className="mb-5">
      <h1 className="text-3xl font-bold tracking-tight text-stone-900">Order prasadam</h1>
      <p className="mt-1 text-stone-700">Choose a temple, pick your prasadam and collect it at the counter on your chosen day.</p>
    </div>
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6">
        <div className={`${card} p-4`}>
          <TemplePicker value={temple?.id ?? ''} onChange={setTemple} />
        </div>
        {temple ? (
          <ItemsList key={temple.id} templeId={temple.id} templeName={temple.name} />
        ) : (
          <div className="rounded-2xl border border-dashed border-orange-300 bg-white/60 p-8 text-center">
            <p aria-hidden="true" className="text-4xl">🪔</p>
            <p className="mt-2 text-stone-800">Choose a temple to see its prasadam items.</p>
          </div>
        )}
      </div>
      <aside className="min-w-0 md:sticky md:top-6 md:self-start">
        {placedOrder ? (
          <OrderConfirmation placed={placedOrder} onDone={() => setPlacedOrder(null)} />
        ) : (
          <Cart onOrderPlaced={setPlacedOrder} />
        )}
      </aside>

      {count > 0 && !placedOrder && !cartInView && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-orange-200 bg-white/95 p-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
          <button type="button" onClick={goToCart} className={`${buttonPrimary} w-full`}>
            View cart · {count} {count === 1 ? 'item' : 'items'} · {formatRupees(cartTotal(cart))}
          </button>
        </div>
      )}
    </div>
    </>
  )
}
