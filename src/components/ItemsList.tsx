import { useMemo, useState } from 'react'
import { getItems, type PrasadamItem } from '../api'
import { useCart } from '../cart/useCart'
import { formatRupees } from '../lib/format'
import { useAsync } from '../hooks/useAsync'
import { ErrorMessage } from './ErrorMessage'


export function ItemsList({ templeId, templeName }: { templeId: string; templeName: string }) {
  const { state, reload } = useAsync(() => getItems(templeId), templeId)
  const [search, setSearch] = useState('')
  const { cart, dispatch, locked } = useCart()
  const [pending, setPending] = useState<PrasadamItem | null>(null)
  const cartIsOtherTemple = cart.lines.length > 0 && cart.templeId !== templeId

  const addToCart = (item: PrasadamItem) => {
    if (cartIsOtherTemple) {
      setPending(item) // ask before throwing away the other temple's cart
      return
    }
    dispatch({ type: 'add', templeId, templeName, item })
  }
  const confirmReplace = () => {
    if (pending) dispatch({ type: 'add', templeId, templeName, item: pending })
    setPending(null)
  }

  // Inactive items are not offered for ordering, so they never reach the UI.
  const activeItems = useMemo(
    () => (state.status === 'success' ? state.data.filter((i) => i.active) : []),
    [state],
  )
  const query = search.trim().toLowerCase()
  const visible = useMemo(
    () => (query ? activeItems.filter((i) => i.name.toLowerCase().includes(query)) : activeItems),
    [activeItems, query],
  )

  if (state.status === 'error') {
    return <ErrorMessage title="Couldn't load prasadam items" message={state.error.message} onRetry={reload} />
  }

  if (state.status === 'loading') {
    return (
      <div role="status" aria-live="polite" aria-busy="true">
        <span className="sr-only">Loading prasadam items…</span>
        <ul className="space-y-2" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="flex animate-pulse items-center justify-between rounded-lg border border-stone-200 bg-white p-4">
              <div className="h-4 w-40 rounded bg-stone-200" />
              <div className="h-4 w-14 rounded bg-stone-200" />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <section aria-label="Prasadam items">
      <label htmlFor="item-search" className="mb-1 block text-sm font-medium text-stone-700">
        Search items
      </label>
      <input
        id="item-search"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="e.g. laddu"
        className="mb-4 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 placeholder:text-stone-400"
      />

      {pending && (
        <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="text-sm">
            Your cart has items from {cart.templeName}. An order can only be for one temple. Start a new cart with{' '}
            {pending.name}?
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={confirmReplace} className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700">
              Start new cart
            </button>
            <button type="button" onClick={() => setPending(null)} className="rounded-md border border-amber-400 px-3 py-1.5 text-sm font-medium">
              Keep current cart
            </button>
          </div>
        </div>
      )}

      {activeItems.length === 0 ? (
        <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-stone-600">
          No prasadam items are available at this temple right now.
        </p>
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-stone-600">
          <p>No items match “{search.trim()}”.</p>
          <button type="button" onClick={() => setSearch('')} className="mt-2 text-sm font-medium text-orange-700 underline">
            Clear search
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((item) => {
            const inCart = cart.templeId === templeId ? (cart.lines.find((l) => l.itemId === item.id)?.quantity ?? 0) : 0
            return (
              <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white p-4">
                <div>
                  <span className="font-medium text-stone-900">{item.name}</span>
                  {inCart > 0 && <p className="text-xs text-orange-700">{inCart} in cart</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums text-stone-700">{formatRupees(item.price)}</span>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => addToCart(item)}
                    aria-label={`Add ${item.name} to cart`}
                    className="rounded-md bg-orange-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-orange-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
