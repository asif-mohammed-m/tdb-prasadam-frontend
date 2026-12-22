import { buttonPrimary } from '../lib/ui'

type Props = { title: string; message: string; onRetry?: () => void }

export function ErrorMessage({ title, message, onRetry }: Props) {
  return (
    <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${buttonPrimary} mt-3 !bg-red-700 hover:!bg-red-800`}>
          Try again
        </button>
      )}
    </div>
  )
}
