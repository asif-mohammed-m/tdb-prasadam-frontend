import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, createOrder, getCounters, type Order } from '../api'
import { useCart } from '../cart/useCart'
import { useAsync } from '../hooks/useAsync'
import { localToday } from '../lib/date'
import { validateOrderForm, type OrderFormErrors, type OrderFormValues } from '../lib/validateOrderForm'
import { ErrorMessage } from './ErrorMessage'

const inputClass = (invalid: boolean) =>
  `w-full rounded-lg border bg-white px-3 py-2 text-stone-900 ${invalid ? 'border-red-500' : 'border-stone-300'}`

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-stone-700">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}

export function OrderForm({ onOrderPlaced }: { onOrderPlaced: (order: Order) => void }) {
  const { cart, dispatch } = useCart()
  const templeId = cart.templeId ?? ''
  const counters = useAsync(() => getCounters(templeId), templeId)

  const [values, setValues] = useState<OrderFormValues>({ customerName: '', phone: '', counterId: '', pickupDate: '' })
  const [touched, setTouched] = useState<Partial<Record<keyof OrderFormValues, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<ApiError | Error | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const errors: OrderFormErrors = validateOrderForm(values)
  const shown = (field: keyof OrderFormValues) => (submitted || touched[field] ? errors[field] : undefined)

  const set = (field: keyof OrderFormValues) => (value: string) => setValues((v) => ({ ...v, [field]: value }))
  const blur = (field: keyof OrderFormValues) => () => setTouched((t) => ({ ...t, [field]: true }))
  const aria = (field: keyof OrderFormValues) => ({
    'aria-invalid': shown(field) ? true : undefined,
    'aria-describedby': shown(field) ? `${field}-error` : undefined,
    onBlur: blur(field),
  })

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    setSubmitted(true)
    const firstInvalid = (Object.keys(errors) as (keyof OrderFormValues)[])[0]
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`#${firstInvalid}`)?.focus()
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const order = await createOrder({
        templeId,
        counterId: values.counterId,
        customerName: values.customerName.trim(),
        phone: values.phone,
        pickupDate: values.pickupDate,
        items: cart.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })),
      })
      dispatch({ type: 'clear' })
      onOrderPlaced(order)
    } catch (err) {
      setSubmitError(err instanceof Error ? err : new Error(String(err)))
      setSubmitting(false)
    }
  }

  const retryable = submitError instanceof ApiError && submitError.retryable

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-6 space-y-4 border-t border-stone-200 pt-4">
      <h3 className="font-semibold text-stone-900">Your details</h3>

      <Field id="customerName" label="Name" error={shown('customerName')}>
        <input
          id="customerName"
          autoComplete="name"
          value={values.customerName}
          onChange={(e) => set('customerName')(e.target.value)}
          className={inputClass(!!shown('customerName'))}
          {...aria('customerName')}
        />
      </Field>

      <Field id="phone" label="Phone number" error={shown('phone')}>
        <input
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          value={values.phone}
          onChange={(e) => set('phone')(e.target.value.replace(/\D/g, ''))}
          className={inputClass(!!shown('phone'))}
          {...aria('phone')}
        />
      </Field>

      {counters.state.status === 'error' ? (
        <ErrorMessage title="Couldn't load collection counters" message={counters.state.error.message} onRetry={counters.reload} />
      ) : (
        <Field id="counterId" label="Collection counter" error={shown('counterId')}>
          <select
            id="counterId"
            value={values.counterId}
            disabled={counters.state.status === 'loading'}
            onChange={(e) => set('counterId')(e.target.value)}
            className={inputClass(!!shown('counterId'))}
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

      <Field id="pickupDate" label="Collection date" error={shown('pickupDate')}>
        <input
          id="pickupDate"
          type="date"
          min={localToday()}
          value={values.pickupDate}
          onChange={(e) => set('pickupDate')(e.target.value)}
          className={inputClass(!!shown('pickupDate'))}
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

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-orange-600 px-4 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'Placing order…' : 'Place order'}
      </button>
    </form>
  )
}
