import { useRef, useState } from 'react'
import { useCart } from '../cart/useCart'
import { MAX_QUANTITY, cartCount, cartTotal, type CartLine } from '../cart/cartState'
import { formatRupees } from '../lib/format'
import type { PlacedOrder } from '../lib/placedOrder'
import { card } from '../lib/ui'
import { OrderForm } from './OrderForm'

const stepBtn =
  'h-11 w-11 shrink-0 rounded-xl border border-stone-500 bg-white text-xl leading-none text-stone-900 shadow-sm motion-safe:transition hover:bg-orange-50 disabled:opacity-40 disabled:hover:bg-white'

/** A real labelled number field, so quantities can be typed as well as stepped. */
function QuantityInput({ line, disabled }: { line: CartLine; disabled: boolean }) {
  const { dispatch } = useCart()
  const [draft, setDraft] = useState<string | null>(null) // text while typing, null when not editing
  const id = `qty-${line.itemId}`

  function onChange(value: string) {
    setDraft(value)
    const n = Number(value)
    if (value !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY) {
      dispatch({ type: 'setQuantity', itemId: line.itemId, quantity: n })
    }
  }

  return (
    <>
      <label htmlFor={id} className="sr-only">
        Quantity of {line.name}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_QUANTITY}
        disabled={disabled}
        value={draft ?? String(line.quantity)}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setDraft(null)}
        className="h-11 w-16 rounded-xl border border-stone-500 bg-white px-1 text-center text-base tabular-nums text-stone-900 shadow-sm disabled:bg-stone-100"
      />
    </>
  )
}

export function Cart({ onOrderPlaced }: { onOrderPlaced: (order: PlacedOrder) => void }) {
  const { cart, dispatch, locked } = useCart()
  const heading = useRef<HTMLHeadingElement>(null)
  const count = cartCount(cart)

  function remove(itemId: string) {
    dispatch({ type: 'remove', itemId })
    heading.current?.focus() // the Remove button is about to disappear; keep keyboard focus in the cart
  }

  return (
    <section id="cart" aria-label="Cart" className={`${card} overflow-hidden`}>
      <div className="flex items-center justify-between gap-2 border-b border-orange-100 bg-orange-50 px-4 py-3">
        <h2 id="cart-heading" ref={heading} tabIndex={-1} className="text-xl font-semibold text-stone-900 outline-offset-4">
          Your cart
        </h2>
        {count > 0 && (
          <span aria-hidden="true" className="rounded-full bg-orange-700 px-2.5 py-0.5 text-sm font-semibold text-white">
            {count}
          </span>
        )}
      </div>
      <div className="p-4">
      {/* Announces changes to screen reader users without moving focus */}
      <p role="status" className="sr-only">
        {count > 0 ? `Cart updated: ${count} ${count === 1 ? 'item' : 'items'}, total ${formatRupees(cartTotal(cart))}` : 'Cart now empty'}
      </p>

      {cart.lines.length === 0 ? (
        <div className="py-4 text-center">
          <p aria-hidden="true" className="text-4xl">🛒</p>
          <p className="mt-2 text-stone-700">Your cart is empty. Add some prasadam to get started.</p>
        </div>
      ) : (
        <>
          <p className="font-medium text-stone-800">{cart.templeName}</p>
          <ul className="mt-3 divide-y divide-stone-200">
            {cart.lines.map((line) => (
              <li key={line.itemId} className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-stone-900">{line.name}</p>
                    <p className="text-sm text-stone-700">{formatRupees(line.unitPrice)} each</p>
                  </div>
                  <p className="font-medium tabular-nums text-stone-900">{formatRupees(line.unitPrice * line.quantity)}</p>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={stepBtn}
                      aria-label={`Decrease quantity of ${line.name}`}
                      disabled={locked || line.quantity <= 1}
                      onClick={() => dispatch({ type: 'setQuantity', itemId: line.itemId, quantity: line.quantity - 1 })}
                    >
                      <span aria-hidden="true">−</span>
                    </button>
                    <QuantityInput line={line} disabled={locked} />
                    <button
                      type="button"
                      className={stepBtn}
                      aria-label={`Increase quantity of ${line.name}`}
                      disabled={locked || line.quantity >= MAX_QUANTITY}
                      onClick={() => dispatch({ type: 'setQuantity', itemId: line.itemId, quantity: line.quantity + 1 })}
                    >
                      <span aria-hidden="true">+</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${line.name}`}
                    disabled={locked}
                    onClick={() => remove(line.itemId)}
                    className="inline-flex min-h-11 items-center rounded-xl border border-red-300 px-4 text-base font-medium text-red-800 motion-safe:transition hover:bg-red-50 disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-2 flex items-center justify-between rounded-xl bg-orange-50 px-3 py-3 text-xl font-bold text-stone-900">
            <span>Total</span>
            <span data-testid="cart-total" className="tabular-nums">
              {formatRupees(cartTotal(cart))}
            </span>
          </div>

          <OrderForm onOrderPlaced={onOrderPlaced} />
        </>
      )}
      </div>
    </section>
  )
}
