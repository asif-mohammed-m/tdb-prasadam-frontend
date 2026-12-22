import { useMemo, useState } from 'react'
import { getItems } from '../api'
import { useAsync } from '../hooks/useAsync'
import { ErrorMessage } from './ErrorMessage'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function ItemsList({ templeId }: { templeId: string }) {
  const { state, reload } = useAsync(() => getItems(templeId), templeId)
  const [search, setSearch] = useState('')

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
          {visible.map((item) => (
            <li key={item.id} className="flex items-center justify-between rounded-lg border border-stone-200 bg-white p-4">
              <span className="font-medium text-stone-900">{item.name}</span>
              <span className="tabular-nums text-stone-700">{rupees.format(item.price)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
