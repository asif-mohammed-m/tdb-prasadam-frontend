import { useEffect, useRef } from 'react'
import { formatRupees } from '../lib/format'
import { card } from '../lib/ui'
import type { PlacedOrder } from '../lib/placedOrder'

export function OrderConfirmation({ placed, onDone }: { placed: PlacedOrder; onDone: () => void }) {
  const { order, counterName, counterLocation } = placed
  const heading = useRef<HTMLHeadingElement>(null)

  // Move focus here so keyboard and screen-reader users land on the result.
  useEffect(() => heading.current?.focus(), [])

  return (
    <section aria-label="Order confirmation" className={`${card} overflow-hidden !border-green-300`}>
      <div className="bg-green-50 px-4 py-5 text-center text-green-950">
        <span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-700 text-white">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12 5 5 9-10" />
          </svg>
        </span>
        <h2 ref={heading} tabIndex={-1} className="mt-3 text-xl font-bold outline-none">
          Order placed 🙏
        </h2>
        <p className="mt-1">Thank you, {order.customerName}.</p>
      </div>
      <div className="p-4 text-stone-900">

      <dl className="mt-3 space-y-2">
        <div>
          <dt className="font-medium">Order number</dt>
          <dd><span className="inline-block rounded-lg bg-orange-100 px-2.5 py-1 font-mono text-lg font-bold text-orange-950">{order.id}</span></dd>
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

      <ul className="mt-3 divide-y divide-stone-200 border-y border-stone-200">
        {order.lines.map((l) => (
          <li key={l.itemId} className="flex justify-between py-1.5">
            <span>
              {l.name} × {l.quantity}
            </span>
            <span className="tabular-nums">{formatRupees(l.unitPrice * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-between text-xl font-bold">
        <span>Total</span>
        <span data-testid="confirmation-total" className="tabular-nums">
          {formatRupees(order.total)}
        </span>
      </p>

      <button type="button" onClick={onDone} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-green-800 px-4 py-2 text-base font-semibold text-white shadow-sm hover:bg-green-900">
        Place another order
      </button>
      </div>
    </section>
  )
}
