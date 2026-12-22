import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, createOrder, getCounters } from '../api'
import { useCart } from '../cart/useCart'
import { useAsync } from '../hooks/useAsync'
import { localToday } from '../lib/date'
import type { PlacedOrder } from '../lib/placedOrder'
import { buttonPrimary, control, controlInvalid } from '../lib/ui'
import { validateOrderForm, type OrderFormErrors, type OrderFormValues } from '../lib/validateOrderForm'
import { ErrorMessage } from './ErrorMessage'

const newKey = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
type FieldName = keyof OrderFormValues

function Field({ id, label, error, announce, hint, children }: { id: string; label: string; error?: string; announce: boolean; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-base font-medium text-stone-800">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mb-1 text-sm text-stone-700">
          {hint}
        </p>
      )}
      {children}
      {error && (
        // Shown next to the field and linked to it with aria-describedby. Errors that appear when a
        // field is left (before any submit) are announced; after a submit the summary does the announcing.
        <p id={`${id}-error`} role={announce ? 'alert' : undefined} className="mt-1 text-base font-medium text-red-800">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      )}
    </div>
  )
}

export function OrderForm({ onOrderPlaced }: { onOrderPlaced: (placed: PlacedOrder) => void }) {
  const { cart, dispatch, setLocked } = useCart()
  const templeId = cart.templeId ?? ''
  const counters = useAsync(() => getCounters(templeId), templeId)

  const [values, setValues] = useState<OrderFormValues>({ customerName: '', phone: '', counterId: '', pickupDate: '' })
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [attempts, setAttempts] = useState(0) // invalid submit attempts: each one moves focus to the summary
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<ApiError | Error | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  // Synchronous guard: state updates are async, so a fast double click could slip past `submitting`.
  const inFlight = useRef(false)
  // One idempotency key per distinct order. A retry of the same order reuses it, so even if the
  // first attempt actually went through, the server returns that order instead of creating another.
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null)

  const errors: OrderFormErrors = validateOrderForm(values)
  const errorList = (Object.keys(errors) as FieldName[]).map((f) => ({ field: f, message: errors[f]! }))
  const shown = (field: FieldName) => (submitted || touched[field] ? errors[field] : undefined)

  useEffect(() => {
    if (attempts > 0) summaryRef.current?.focus()
  }, [attempts])

  const set = (field: FieldName) => (value: string) => setValues((v) => ({ ...v, [field]: value }))
  const aria = (field: FieldName, hasHint = false) => ({
    'aria-invalid': shown(field) ? true : undefined,
    'aria-describedby': [hasHint ? `${field}-hint` : '', shown(field) ? `${field}-error` : ''].filter(Boolean).join(' ') || undefined,
    onBlur: () => setTouched((t) => ({ ...t, [field]: true })),
  })
  const cls = (field: FieldName) => `${control} ${shown(field) ? controlInvalid : ''}`

  const focusField = (field: FieldName) => formRef.current?.querySelector<HTMLElement>(`#${field}`)?.focus()

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    if (inFlight.current) return // already placing this order: ignore extra clicks / Enter presses

    setSubmitted(true)
    if (errorList.length > 0) {
      setAttempts((n) => n + 1)
      return
    }

    const payload = {
      templeId,
      counterId: values.counterId,
      customerName: values.customerName.trim(),
      phone: values.phone,
      pickupDate: values.pickupDate,
      items: cart.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })),
    }
    const fingerprint = JSON.stringify(payload)
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: newKey() }

    inFlight.current = true
    setSubmitting(true)
    setLocked(true)
    setSubmitError(null)
    try {
      const order = await createOrder({ ...payload, idempotencyKey: attempt.current.key })
      attempt.current = null
      const counter = counters.state.status === 'success' ? counters.state.data.find((c) => c.id === order.counterId) : undefined
      dispatch({ type: 'clear' })
      onOrderPlaced({ order, counterName: counter?.name ?? order.counterId, counterLocation: counter?.location ?? '' })
    } catch (err) {
      // Cart and form values are left exactly as they were so the devotee can try again.
      setSubmitError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      inFlight.current = false
      setSubmitting(false)
      setLocked(false)
    }
  }

  const retryable = submitError instanceof ApiError && submitError.retryable
  const showSummary = submitted && errorList.length > 0

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-label="Order details" className="mt-6 space-y-4 border-t border-stone-300 pt-4">
      <h3 className="text-lg font-semibold text-stone-900">Your details</h3>

      {showSummary && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="group"
          aria-labelledby="error-summary-title"
          className="rounded-lg border-2 border-red-700 bg-red-50 p-3 text-red-900"
        >
          <p id="error-summary-title" className="font-semibold">
            {errorList.length === 1 ? 'There is 1 problem with your details' : `There are ${errorList.length} problems with your details`}
          </p>
          <ul className="mt-1">
            {errorList.map(({ field, message }) => (
              <li key={field}>
                <button type="button" onClick={() => focusField(field)} className="min-h-11 text-left text-base font-medium text-red-900 underline">
                  {message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Field id="customerName" label="Name" error={shown('customerName')} announce={!submitted}>
        <input
          id="customerName"
          autoComplete="name"
          value={values.customerName}
          onChange={(e) => set('customerName')(e.target.value)}
          className={cls('customerName')}
          {...aria('customerName')}
        />
      </Field>

      <Field id="phone" label="Phone number" hint="10-digit mobile number" error={shown('phone')} announce={!submitted}>
        <input
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          value={values.phone}
          onChange={(e) => set('phone')(e.target.value.replace(/\D/g, ''))}
          className={cls('phone')}
          {...aria('phone', true)}
        />
      </Field>

      {counters.state.status === 'error' ? (
        <ErrorMessage title="Couldn't load collection counters" message={counters.state.error.message} onRetry={counters.reload} />
      ) : (
        <Field id="counterId" label="Collection counter" error={shown('counterId')} announce={!submitted}>
          <select
            id="counterId"
            value={values.counterId}
            disabled={counters.state.status === 'loading'}
            onChange={(e) => set('counterId')(e.target.value)}
            className={cls('counterId')}
            {...aria('counterId')}
          >
            <option value="">{counters.state.status === 'loading' ? 'Loading counters…' : 'Select a counter'}</option>
            {counters.state.status === 'success' &&
              counters.state.data.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.location}
                </option>
              ))}
          </select>
        </Field>
      )}

      <Field id="pickupDate" label="Collection date" error={shown('pickupDate')} announce={!submitted}>
        <input
          id="pickupDate"
          type="date"
          min={localToday()}
          value={values.pickupDate}
          onChange={(e) => set('pickupDate')(e.target.value)}
          className={cls('pickupDate')}
          {...aria('pickupDate')}
        />
      </Field>

      {submitError && (
        <ErrorMessage
          title="Couldn't place your order"
          message={submitError.message}
          onRetry={retryable ? () => void submit() : undefined}
        />
      )}

      <button type="submit" disabled={submitting} aria-busy={submitting} className={`${buttonPrimary} w-full`}>
        {submitting ? 'Placing order…' : 'Place order'}
      </button>
    </form>
  )
}
