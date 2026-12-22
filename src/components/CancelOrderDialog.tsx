import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ApiError, cancelOrder, type Order } from '../api'
import { formatRupees } from '../lib/format'

type Props = { order: Order; onClose: () => void; onCancelled: (order: Order) => void }

export function CancelOrderDialog({ order, onClose, onCancelled }: Props) {
  const keepRef = useRef<HTMLButtonElement>(null)
  const inFlight = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  // Focus the safe choice first, and give focus back to the page when the dialog closes.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    keepRef.current?.focus()
    return () => opener?.focus()
  }, [])

  async function confirm() {
    if (inFlight.current) return
    inFlight.current = true
    setSubmitting(true)
    setError(null)
    try {
      onCancelled(await cancelOrder(order.id))
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape' && !submitting) onClose()
    if (e.key === 'Tab') {
      // Keep keyboard focus inside the dialog
      const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  const retryable = error instanceof ApiError && error.retryable

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4" onKeyDown={onKeyDown}>
      <div role="dialog" aria-modal="true" aria-labelledby="cancel-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 id="cancel-title" className="text-lg font-semibold text-stone-900">
          Cancel order {order.id}?
        </h2>
        <p className="mt-2 text-sm text-stone-700">
          {order.customerName} · {order.phone} · {formatRupees(order.total)}. This can’t be undone.
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-800">
            {error.message}
            {retryable ? ' You can try again.' : ''}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={keepRef}
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50"
          >
            Keep order
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={submitting}
            className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? 'Cancelling…' : error ? 'Try again' : 'Yes, cancel order'}
          </button>
        </div>
      </div>
    </div>
  )
}
