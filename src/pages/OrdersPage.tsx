import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { getOrders, type Order, type OrderStatus, type Page } from '../api'
import { CancelOrderDialog } from '../components/CancelOrderDialog'
import { ErrorMessage } from '../components/ErrorMessage'
import { useAsync } from '../hooks/useAsync'
import { isValidIsoDate } from '../lib/date'
import { formatRupees } from '../lib/format'

const PAGE_SIZE = 10
const STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'PLACED', label: 'Placed' },
  { value: 'COLLECTED', label: 'Collected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]
const badge: Record<OrderStatus, string> = {
  PLACED: 'bg-blue-100 text-blue-800',
  COLLECTED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-stone-200 text-stone-700',
}
const labelOf = (s: OrderStatus) => STATUSES.find((x) => x.value === s)!.label

const fieldClass = 'rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900'

export function OrdersPage() {
  const [params, setParams] = useSearchParams()

  // The URL is the source of truth for filters and page, so they survive a refresh.
  const rawStatus = params.get('status')
  const status = STATUSES.find((s) => s.value === rawStatus)?.value
  const rawDate = params.get('date') ?? ''
  const date = isValidIsoDate(rawDate) ? rawDate : ''
  const phone = (params.get('phone') ?? '').replace(/\D/g, '')
  const requestedPage = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)

  function update(changes: Record<string, string | undefined>, opts: { keepPage?: boolean; replace?: boolean } = {}) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        if (!opts.keepPage) next.delete('page') // any filter change goes back to page 1
        return next
      },
      { replace: opts.replace },
    )
  }
  const goToPage = (n: number) => update({ page: n > 1 ? String(n) : undefined }, { keepPage: true })

  // Phone search is debounced so we don't query on every keystroke.
  const [phoneInput, setPhoneInput] = useState(phone)
  const [syncedPhone, setSyncedPhone] = useState(phone)
  if (phone !== syncedPhone) {
    setSyncedPhone(phone) // URL changed (back button, clear filters): reflect it in the box
    setPhoneInput(phone)
  }
  useEffect(() => {
    if (phoneInput === phone) return
    const timer = setTimeout(() => update({ phone: phoneInput || undefined }, { replace: true }), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneInput, phone])

  const { state, reload } = useAsync(
    () =>
      getOrders({
        status,
        pickupFrom: date || undefined,
        pickupTo: date || undefined,
        phone: phone || undefined,
        page: requestedPage,
        pageSize: PAGE_SIZE,
      }),
    [status, date, phone, requestedPage].join('|'),
  )

  // If the URL asks for a page that no longer exists, the API clamps it; keep the URL honest.
  const loaded: Page<Order> | null = state.status === 'success' ? state.data : null
  const loadedPage = loaded?.page
  useEffect(() => {
    if (loadedPage !== undefined && loadedPage !== requestedPage) {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (loadedPage > 1) next.set('page', String(loadedPage))
          else next.delete('page')
          return next
        },
        { replace: true },
      )
    }
  }, [loadedPage, requestedPage, setParams])

  // Cancelled orders are patched into the list in place, so no reload is needed.
  const [overlay, setOverlay] = useState<{ base: Page<Order> | null; byId: Record<string, Order> }>({ base: null, byId: {} })
  const byId = overlay.base === loaded ? overlay.byId : {}
  const rows = loaded?.data.map((o) => byId[o.id] ?? o) ?? []
  const [cancelling, setCancelling] = useState<Order | null>(null)

  const hasFilters = Boolean(status || date || phone)
  const clearFilters = () => setParams(new URLSearchParams())

  return (
    <section aria-label="Orders">
      <h2 className="text-xl font-semibold text-stone-900">Orders</h2>
      <p className="text-sm text-stone-600">Look up orders when devotees arrive to collect.</p>

      <form onSubmit={(e) => e.preventDefault()} className="mt-4 flex flex-wrap items-end gap-3" aria-label="Order filters">
        <div>
          <label htmlFor="f-phone" className="mb-1 block text-sm font-medium text-stone-700">
            Phone number
          </label>
          <input
            id="f-phone"
            type="search"
            inputMode="numeric"
            maxLength={10}
            placeholder="Search by phone"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
            className={`${fieldClass} w-48`}
          />
        </div>
        <div>
          <label htmlFor="f-status" className="mb-1 block text-sm font-medium text-stone-700">
            Status
          </label>
          <select id="f-status" value={status ?? ''} onChange={(e) => update({ status: e.target.value || undefined })} className={fieldClass}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-date" className="mb-1 block text-sm font-medium text-stone-700">
            Collection date
          </label>
          <input id="f-date" type="date" value={date} onChange={(e) => update({ date: e.target.value || undefined })} className={fieldClass} />
        </div>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="pb-2 text-sm font-medium text-orange-700 underline">
            Clear filters
          </button>
        )}
        <button type="button" onClick={reload} className="ml-auto rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100">
          Refresh
        </button>
      </form>

      <div className="mt-4">
        {state.status === 'error' ? (
          <ErrorMessage title="Couldn't load orders" message={state.error.message} onRetry={reload} />
        ) : state.status === 'loading' ? (
          <div role="status" aria-busy="true">
            <span className="sr-only">Loading orders…</span>
            <div aria-hidden="true" className="space-y-2">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-stone-200" />
              ))}
            </div>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-stone-600">
            <p>No orders match these filters.</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="mt-2 text-sm font-medium text-orange-700 underline">
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 text-stone-600">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Order</th>
                    <th scope="col" className="px-3 py-2 font-medium">Devotee</th>
                    <th scope="col" className="px-3 py-2 font-medium">Collection date</th>
                    <th scope="col" className="px-3 py-2 font-medium">Items</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Total</th>
                    <th scope="col" className="px-3 py-2 font-medium">Status</th>
                    <th scope="col" className="px-3 py-2"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {rows.map((o) => (
                    <tr key={o.id}>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-stone-900">{o.id}</td>
                      <td className="px-3 py-2">
                        <div className="text-stone-900">{o.customerName}</div>
                        <div className="text-xs text-stone-500">{o.phone}</div>
                      </td>
                      <td className="px-3 py-2 tabular-nums">{o.pickupDate}</td>
                      <td className="px-3 py-2 text-stone-700">{o.lines.map((l) => `${l.name} × ${l.quantity}`).join(', ')}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatRupees(o.total)}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${badge[o.status]}`}>{labelOf(o.status)}</span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {o.status === 'PLACED' && (
                          <button
                            type="button"
                            aria-label={`Cancel order ${o.id}`}
                            onClick={() => setCancelling(o)}
                            className="text-sm font-medium text-red-700 underline hover:text-red-900"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav aria-label="Pagination" className="mt-3 flex items-center justify-between text-sm text-stone-700">
              <p aria-live="polite">
                Showing {(loaded!.page - 1) * loaded!.pageSize + 1}–{(loaded!.page - 1) * loaded!.pageSize + rows.length} of {loaded!.total} orders
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => goToPage(loaded!.page - 1)}
                  disabled={loaded!.page <= 1}
                  className="rounded-md border border-stone-300 bg-white px-3 py-1.5 font-medium hover:bg-stone-100 disabled:opacity-40"
                >
                  Previous
                </button>
                <span>
                  Page {loaded!.page} of {loaded!.totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(loaded!.page + 1)}
                  disabled={loaded!.page >= loaded!.totalPages}
                  className="rounded-md border border-stone-300 bg-white px-3 py-1.5 font-medium hover:bg-stone-100 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </nav>
          </>
        )}
      </div>

      {cancelling && (
        <CancelOrderDialog
          order={cancelling}
          onClose={() => setCancelling(null)}
          onCancelled={(updated) => setOverlay({ base: loaded, byId: { ...byId, [updated.id]: updated } })}
        />
      )}
    </section>
  )
}
