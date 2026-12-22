import { getTemples, type Temple } from '../api'
import { useAsync } from '../hooks/useAsync'
import { ErrorMessage } from './ErrorMessage'

type Props = { value: string; onChange: (temple: Temple | null) => void }

export function TemplePicker({ value, onChange }: Props) {
  const { state, reload } = useAsync(getTemples, 'temples')

  if (state.status === 'error') {
    return <ErrorMessage title="Couldn't load temples" message={state.error.message} onRetry={reload} />
  }

  const loading = state.status === 'loading'
  return (
    <div>
      <label htmlFor="temple" className="mb-1 block text-sm font-medium text-stone-700">
        Temple
      </label>
      <select
        id="temple"
        value={value}
        disabled={loading}
        onChange={(e) =>
          onChange(state.status === 'success' ? (state.data.find((t) => t.id === e.target.value) ?? null) : null)
        }
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 disabled:bg-stone-100 disabled:text-stone-500"
      >
        <option value="">{loading ? 'Loading temples…' : 'Select a temple'}</option>
        {state.status === 'success' &&
          state.data.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} — {t.city}
            </option>
          ))}
      </select>
      {loading && <p role="status" className="sr-only">Loading temples</p>}
    </div>
  )
}
