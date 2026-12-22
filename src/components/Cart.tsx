import type { PlacedOrder } from '../lib/placedOrder'
import { useCart } from '../cart/useCart'
import { MAX_QUANTITY, cartTotal } from '../cart/cartState'
import { formatRupees } from '../lib/format'
import { OrderForm } from './OrderForm'

const stepBtn =
  'h-8 w-8 rounded-md border border-stone-300 text-lg leading-none text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:hover:bg-transparent'

export function Cart({ onOrderPlaced }: { onOrderPlaced: (placed: PlacedOrder) => void }) {
  const { cart, dispatch, locked } = useCart()

  return (
    <section aria-label="Cart" className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold text-stone-900">Your cart</h2>

      {cart.lines.length === 0 ? (
        <p className="mt-2 text-stone-600">Your cart is empty. Add some prasadam to get started.</p>
      ) : (
        <>
          <p className="text-sm text-stone-600">{cart.templeName}</p>
          <ul className="mt-3 divide-y divide-stone-100">
            {cart.lines.map((line) => (
              <li key={line.itemId} className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-stone-900">{line.name}</p>
                    <p className="text-sm text-stone-500">{formatRupees(line.unitPrice)} each</p>
                  </div>
                  <p className="font-medium tabular-nums text-stone-900">{formatRupees(line.unitPrice * line.quantity)}</p>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={stepBtn}
                      aria-label={`Decrease quantity of ${line.name}`}
                      disabled={locked || line.quantity <= 1}
                      onClick={() => dispatch({ type: 'setQuantity', itemId: line.itemId, quantity: line.quantity - 1 })}
                    >
                      −
                    </button>
                    <span aria-label={`Quantity of ${line.name}`} role="status" className="w-8 text-center tabular-nums">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      className={stepBtn}
                      aria-label={`Increase quantity of ${line.name}`}
                      disabled={locked || line.quantity >= MAX_QUANTITY}
                      onClick={() => dispatch({ type: 'setQuantity', itemId: line.itemId, quantity: line.quantity + 1 })}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${line.name}`}
                    disabled={locked}
                    onClick={() => dispatch({ type: 'remove', itemId: line.itemId })}
                    className="text-sm text-red-700 underline hover:text-red-900 disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-2 flex items-center justify-between border-t border-stone-200 pt-3 text-lg font-semibold text-stone-900">
            <span>Total</span>
            <span data-testid="cart-total" className="tabular-nums">
              {formatRupees(cartTotal(cart))}
            </span>
          </div>

          <OrderForm onOrderPlaced={onOrderPlaced} />
        </>
      )}
    </section>
  )
}
