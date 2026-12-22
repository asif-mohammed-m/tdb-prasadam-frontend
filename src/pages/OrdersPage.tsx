import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { getOrders, type Order, type OrderStatus, type Page } from '../api'
import { CancelOrderDialog } from '../components/CancelOrderDialog'
import { ErrorMessage } from '../components/ErrorMessage'
import { useAsync } from '../hooks/useAsync'
import { isValidIsoDate } from '../lib/date'
import { formatRupees } from '../lib/format'
import { buttonSecondary, card, control, linkButton } from '../lib/ui'

const PAGE_SIZE = 10
const STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'PLACED', label: 'Placed' },
  { value: 'COLLECTED', label: 'Collected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]
const badge: Record<OrderStatus, { pill: string; dot: string }> = {
  PLACED: { pill: 'bg-blue-100 text-blue-900', dot: 'bg-blue-700' },
  COLLECTED: { pill: 'bg-green-100 text-green-900', dot: 'bg-green-700' },
  CANCELLED: { pill: 'bg-stone-200 text-stone-900', dot: 'bg-stone-600' },
}
const labelOf = (s: OrderStatus) => STATUSES.find((x) => x.value === s)!.label

/** One table cell. On phones it shows its own label before the value (CSS-generated). */
function Cell({ label, className = '', children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div
      role="cell"
      data-label={label}
      className={`block py-1 before:mr-2 before:text-sm before:font-medium before:text-stone-700 before:content-[attr(data-label)] lg:table-cell lg:px-3 lg:py-2 lg:before:content-none ${label === '' ? 'before:content-none' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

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
  // The Cancel button disappears once an order is cancelled, so move focus to that row instead of losing it.
  const focusRowId = useRef<string | null>(null)
  useEffect(() => {
    if (focusRowId.current) {
      document.getElementById(`order-row-${focusRowId.current}`)?.focus()
      focusRowId.current = null
    }
  })

  const hasFilters = Boolean(status || date || phone)
  const clearFilters = () => setParams(new URLSearchParams())

  return (
    <section aria-label="Orders">
      <h1 className="text-3xl font-bold tracking-tight text-stone-900">Orders</h1>
      <p className="mt-1 text-stone-700">Look up orders when devotees arrive to collect.</p>

      <form onSubmit={(e) => e.preventDefault()} className={`${card} mt-4 grid gap-3 p-4 sm:flex sm:flex-wrap sm:items-end`} aria-label="Order filters">
        <div>
          <label htmlFor="f-phone" className="mb-1 block text-base font-medium text-stone-800">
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
            className={`${control} sm:w-52`}
          />
        </div>
        <div>
          <label htmlFor="f-status" className="mb-1 block text-base font-medium text-stone-800">
            Status
          </label>
          <select id="f-status" value={status ?? ''} onChange={(e) => update({ status: e.target.value || undefined })} className={`${control} sm:w-44`}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-date" className="mb-1 block text-base font-medium text-stone-800">
            Collection date
          </label>
          <input id="f-date" type="date" value={date} onChange={(e) => update({ date: e.target.value || undefined })} className={`${control} sm:w-48`} />
        </div>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className={linkButton}>
            Clear filters
          </button>
        )}
        <button type="button" onClick={reload} className={`${buttonSecondary} sm:ml-auto`}>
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
          <div className="rounded-lg border border-dashed border-stone-400 p-6 text-center text-stone-700">
            <p>No orders match these filters.</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className={`${linkButton} mt-1`}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* On phones each order is a stacked card; from md up it is a normal table. Roles are explicit
                because changing `display` can strip table semantics in some browsers. */}
            <div role="table" aria-label="Orders" className={`${card} block w-full border-0 bg-transparent text-left shadow-none lg:table lg:overflow-hidden lg:border lg:bg-white lg:shadow-sm`}>
              <div role="rowgroup" className="sr-only lg:not-sr-only lg:table-header-group lg:bg-orange-50">
                <div role="row" className="lg:table-row">
                  {['Order', 'Devotee', 'Collection date', 'Items', 'Total', 'Status', 'Actions'].map((h) => (
                    <div key={h} role="columnheader" className="whitespace-nowrap px-3 py-3 text-sm font-semibold uppercase tracking-wide text-stone-800 lg:table-cell">
                      {h === 'Actions' ? <span className="sr-only">Actions</span> : h}
                    </div>
                  ))}
                </div>
              </div>
              <div role="rowgroup" className="block space-y-3 lg:table-row-group lg:space-y-0">
                {rows.map((o) => (
                  <div
                    key={o.id}
                    id={`order-row-${o.id}`}
                    tabIndex={-1}
                    role="row"
                    className={`${card} block p-3 motion-safe:transition lg:table-row lg:rounded-none lg:border-0 lg:border-t lg:border-orange-100 lg:shadow-none lg:hover:bg-orange-50/60 lg:p-0`}
                  >
                    <Cell label="Order" className="whitespace-nowrap font-semibold text-stone-900">
                      {o.id}
                    </Cell>
                    <Cell label="Devotee" className="lg:min-w-40">
                      <span className="text-stone-900">{o.customerName}</span>
                      <span className="block whitespace-nowrap text-sm text-stone-700">{o.phone}</span>
                    </Cell>
                    <Cell label="Collection date" className="whitespace-nowrap tabular-nums">
                      {o.pickupDate}
                    </Cell>
                    <Cell label="Items" className="text-stone-800 lg:min-w-64">
                      {o.lines.map((l) => `${l.name} × ${l.quantity}`).join(', ')}
                    </Cell>
                    <Cell label="Total" className="whitespace-nowrap tabular-nums lg:text-right">
                      {formatRupees(o.total)}
                    </Cell>
                    <Cell label="Status" className="whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-medium ${badge[o.status].pill}`}>
                        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${badge[o.status].dot}`} />
                        {labelOf(o.status)}
                      </span>
                    </Cell>
                    <Cell label="" className="whitespace-nowrap lg:text-right">
                      {o.status === 'PLACED' && (
                        <button
                          type="button"
                          aria-label={`Cancel order ${o.id}`}
                          onClick={() => setCancelling(o)}
                          className="inline-flex min-h-11 items-center rounded-xl border border-red-300 px-4 text-base font-medium text-red-800 motion-safe:transition hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      )}
                    </Cell>
                  </div>
                ))}
              </div>
            </div>

            <nav aria-label="Pagination" className="mt-3 flex flex-col gap-3 text-stone-800 sm:flex-row sm:items-center sm:justify-between">
              <p aria-live="polite">
                Showing {(loaded!.page - 1) * loaded!.pageSize + 1}–{(loaded!.page - 1) * loaded!.pageSize + rows.length} of {loaded!.total} orders
              </p>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => goToPage(loaded!.page - 1)}
                  disabled={loaded!.page <= 1}
                  className={buttonSecondary}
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
                  className={buttonSecondary}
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
          onCancelled={(updated) => {
            focusRowId.current = updated.id
            setOverlay({ base: loaded, byId: { ...byId, [updated.id]: updated } })
          }}
        />
      )}
    </section>
  )
}
