import { useCallback, useEffect, useState } from 'react'

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error }

type Settled<T> = { request: string; result: Exclude<AsyncState<T>, { status: 'loading' }> }

/**
 * Runs `fetcher` whenever `key` changes (or `reload` is called) and exposes
 * loading / success / error state. A result only counts if it belongs to the
 * current request, so switching inputs quickly can never show stale data.
 */
export function useAsync<T>(fetcher: () => Promise<T>, key: string) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled<T> | null>(null)
  const request = `${key}#${attempt}`

  useEffect(() => {
    let ignore = false
    fetcher().then(
      (data) => {
        if (!ignore) setSettled({ request, result: { status: 'success', data } })
      },
      (error: unknown) => {
        if (!ignore) {
          const err = error instanceof Error ? error : new Error(String(error))
          setSettled({ request, result: { status: 'error', error: err } })
        }
      },
    )
    return () => {
      ignore = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request])

  const state: AsyncState<T> = settled?.request === request ? settled.result : { status: 'loading' }
  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { state, reload }
}
