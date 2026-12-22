import { useMemo, useState } from 'react'
import { getItems, type PrasadamItem } from '../api'
import { useCart } from '../cart/useCart'
import { useAsync } from '../hooks/useAsync'
import { formatRupees } from '../lib/format'
import { buttonPrimary, buttonSecondary, card, control, tintFor } from '../lib/ui'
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
        <ul className="space-y-3" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className={`${card} flex animate-pulse items-center gap-3 p-4`}>
              <div className="h-11 w-11 rounded-full bg-stone-200" />
              <div className="h-4 w-40 rounded bg-stone-200" />
              <div className="ml-auto h-4 w-14 rounded bg-stone-200" />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <section aria-label="Prasadam items">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold text-stone-900">{templeName}</h2>
        <p className="shrink-0 text-sm text-stone-700">{activeItems.length} items</p>
      </div>

      <label htmlFor="item-search" className="mb-1 block text-base font-medium text-stone-800">
        Search items
      </label>
      <div className="relative mb-4">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="9" cy="9" r="6" />
          <path d="m14 14 4 4" />
        </svg>
        <input
          id="item-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="e.g. laddu"
          className={`${control} pl-10`}
        />
      </div>

      {query && (
        <p role="status" className="sr-only">
          {`${visible.length} ${visible.length === 1 ? 'item' : 'items'} shown`}
        </p>
      )}

      {pending && (
        <div role="alert" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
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
        <p className="rounded-2xl border border-dashed border-stone-400 bg-white/60 p-6 text-center text-stone-700">
          No prasadam items are available at this temple right now.
        </p>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-400 bg-white/60 p-6 text-center text-stone-700">
          <p aria-hidden="true" className="text-3xl">🔍</p>
          <p className="mt-1">No items match “{search.trim()}”.</p>
          <button type="button" onClick={() => setSearch('')} className="mt-1 min-h-11 text-base font-medium text-orange-800 underline">
            Clear search
          </button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visible.map((item) => {
            const inCart = cart.templeId === templeId ? (cart.lines.find((l) => l.itemId === item.id)?.quantity ?? 0) : 0
            return (
              <li
                key={item.id}
                className={`${card} flex flex-col gap-3 p-4 motion-safe:transition hover:border-orange-300 hover:shadow-md`}
              >
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold ${tintFor(item.name)}`}>
                    {item.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <span className="font-semibold text-stone-900">{item.name}</span>
                    {inCart > 0 && (
                      <p className="mt-0.5">
                        <span className="inline-block rounded-full bg-green-100 px-2 py-0.5 text-sm font-medium text-green-900">{inCart} in cart</span>
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2">
                  <span className="text-lg font-bold tabular-nums text-stone-900">{formatRupees(item.price)}</span>
                  <button type="button" disabled={locked} onClick={() => addToCart(item)} aria-label={`Add ${item.name} to cart`} className={buttonPrimary}>
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M10 4v12M4 10h12" />
                    </svg>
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
