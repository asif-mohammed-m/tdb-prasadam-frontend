import type { Order } from '../api'
import { formatRupees } from '../lib/format'

export function OrderConfirmation({ order, onDone }: { order: Order; onDone: () => void }) {
  return (
    <section aria-label="Order confirmation" className="rounded-xl border border-green-200 bg-green-50 p-4 text-green-900">
      <h2 className="text-lg font-semibold">Order placed 🙏</h2>
      <p className="mt-2 text-sm">
        Thank you, {order.customerName}. Your order <strong>{order.id}</strong> for {formatRupees(order.total)} will be ready
        for collection on {order.pickupDate}.
      </p>
      <button type="button" onClick={onDone} className="mt-3 rounded-md bg-green-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-800">
        Place another order
      </button>
    </section>
  )
}
