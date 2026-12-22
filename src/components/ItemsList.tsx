import { useMemo, useState } from 'react'
import { getItems, type PrasadamItem } from '../api'
import { useCart } from '../cart/useCart'
import { formatRupees } from '../lib/format'
import { buttonPrimary, buttonSecondary, control } from '../lib/ui'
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
      <label htmlFor="item-search" className="mb-1 block text-base font-medium text-stone-800">
        Search items
      </label>
      <input
        id="item-search"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="e.g. laddu"
        className={`${control} mb-4`}
      />

      {query && (
        <p role="status" className="sr-only">
          {`${visible.length} ${visible.length === 1 ? 'item' : 'items'} shown`}
        </p>
      )}

      {pending && (
        <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p>
            Your cart has items from {cart.templeName}. An order can only be for one temple. Start a new cart with{' '}
            {pending.name}?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={confirmReplace} className={`${buttonPrimary} !bg-amber-800 hover:!bg-amber-900`}>
              Start new cart
            </button>
            <button type="button" onClick={() => setPending(null)} className={buttonSecondary}>
              Keep current cart
            </button>
          </div>
        </div>
      )}

      {activeItems.length === 0 ? (
        <p className="rounded-lg border border-dashed border-stone-400 p-6 text-center text-stone-700">
          No prasadam items are available at this temple right now.
        </p>
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-400 p-6 text-center text-stone-700">
          <p>No items match “{search.trim()}”.</p>
          <button type="button" onClick={() => setSearch('')} className="mt-2 min-h-11 text-base font-medium text-orange-800 underline">
            Clear search
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((item) => {
            const inCart = cart.templeId === templeId ? (cart.lines.find((l) => l.itemId === item.id)?.quantity ?? 0) : 0
            return (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-stone-300 bg-white p-4">
                <div className="min-w-0">
                  <span className="font-medium text-stone-900">{item.name}</span>
                  {inCart > 0 && <p className="text-sm text-orange-800">{inCart} in cart</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums text-stone-800">{formatRupees(item.price)}</span>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => addToCart(item)}
                    aria-label={`Add ${item.name} to cart`}
                    className={buttonPrimary}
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
