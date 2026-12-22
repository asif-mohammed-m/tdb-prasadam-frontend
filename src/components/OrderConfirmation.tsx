import { useEffect, useRef } from 'react'
import { formatRupees } from '../lib/format'
import type { PlacedOrder } from '../lib/placedOrder'

export function OrderConfirmation({ placed, onDone }: { placed: PlacedOrder; onDone: () => void }) {
  const { order, counterName, counterLocation } = placed
  const heading = useRef<HTMLHeadingElement>(null)

  // Move focus here so keyboard and screen-reader users land on the result.
  useEffect(() => heading.current?.focus(), [])

  return (
    <section aria-label="Order confirmation" className="rounded-xl border border-green-300 bg-green-50 p-4 text-green-950">
      <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">
        Order placed 🙏
      </h2>
      <p className="mt-1">Thank you, {order.customerName}.</p>

      <dl className="mt-3 space-y-2">
        <div>
          <dt className="font-medium">Order number</dt>
          <dd className="text-base font-semibold">{order.id}</dd>
        </div>
        <div>
          <dt className="font-medium">Collection counter</dt>
          <dd>
            {counterName} — {counterLocation}
          </dd>
        </div>
        <div>
          <dt className="font-medium">Collection date</dt>
          <dd>{order.pickupDate}</dd>
        </div>
      </dl>

      <ul className="mt-3 divide-y divide-green-300 border-y border-green-300">
        {order.lines.map((l) => (
          <li key={l.itemId} className="flex justify-between py-1.5">
            <span>
              {l.name} × {l.quantity}
            </span>
            <span className="tabular-nums">{formatRupees(l.unitPrice * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between text-base font-semibold">
        <span>Total</span>
        <span data-testid="confirmation-total" className="tabular-nums">
          {formatRupees(order.total)}
        </span>
      </p>

      <button type="button" onClick={onDone} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-green-800 px-4 py-2 text-base font-medium text-white hover:bg-green-900">
        Place another order
      </button>
    </section>
  )
}
