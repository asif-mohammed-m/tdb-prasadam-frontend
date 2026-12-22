import { useState } from 'react'
import type { Temple } from '../api'
import { Cart } from '../components/Cart'
import { ItemsList } from '../components/ItemsList'
import { OrderConfirmation } from '../components/OrderConfirmation'
import { TemplePicker } from '../components/TemplePicker'
import type { PlacedOrder } from '../lib/placedOrder'

export function ShopPage() {
  const [temple, setTemple] = useState<Temple | null>(null)
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null)

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <TemplePicker value={temple?.id ?? ''} onChange={setTemple} />
        {temple ? (
          <ItemsList key={temple.id} templeId={temple.id} templeName={temple.name} />
        ) : (
          <p className="text-stone-600">Choose a temple to see its prasadam items.</p>
        )}
      </div>
      <aside className="md:sticky md:top-6 md:self-start">
        {placedOrder ? (
          <OrderConfirmation placed={placedOrder} onDone={() => setPlacedOrder(null)} />
        ) : (
          <Cart onOrderPlaced={setPlacedOrder} />
        )}
      </aside>
    </div>
  )
}
