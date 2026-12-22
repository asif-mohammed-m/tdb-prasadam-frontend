import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetMockDb, setApiConfig } from './api'
import App from './App'

async function openTemple(name: RegExp) {
  const user = userEvent.setup()
  render(<App />)
  const select = await screen.findByLabelText('Temple')
  await waitFor(() => expect(select).toBeEnabled())
  await user.selectOptions(select, await screen.findByRole('option', { name }))
  return user
}

describe('prasadam items list', () => {
  beforeEach(() => {
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 0, maxDelayMs: 5 })
  })

  it('shows a temple’s active items with prices and hides inactive ones', async () => {
    await openTemple(/Sabarimala/)
    const list = await screen.findByRole('list')
    expect(within(list).getByText('Aravana Payasam')).toBeInTheDocument()
    expect(within(list).getByText('₹100')).toBeInTheDocument()
    expect(within(list).queryByText('Mandala Season Hamper')).not.toBeInTheDocument() // inactive
  })

  it('shows a loading state while items load', async () => {
    setApiConfig({ minDelayMs: 50, maxDelayMs: 50 })
    await openTemple(/Sabarimala/)
    expect(await screen.findByText('Loading prasadam items…')).toBeInTheDocument()
    expect(await screen.findByText('Aravana Payasam')).toBeInTheDocument()
  })

  it('typing "ara" shows Aravana and hides items that do not match', async () => {
    const user = await openTemple(/Sabarimala/)
    await screen.findByText('Unniyappam')

    await user.type(screen.getByLabelText('Search items'), 'ara')

    expect(screen.getByText('Aravana Payasam')).toBeInTheDocument()
    expect(screen.queryByText('Unniyappam')).not.toBeInTheDocument()
    expect(screen.queryByText('Ney Payasam')).not.toBeInTheDocument()
  })

  it('shows an empty state when nothing matches and lets you clear the search', async () => {
    const user = await openTemple(/Sabarimala/)
    await user.type(await screen.findByLabelText('Search items'), 'zzz')
    expect(screen.getByText(/No items match/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.getByText('Aravana Payasam')).toBeInTheDocument()
  })

  it('shows an error when loading fails and recovers on retry', async () => {
    const user = await openTemple(/Sabarimala/)
    await screen.findByText('Aravana Payasam')
    // Switch temple while every call fails
    setApiConfig({ failureRate: 1 })
    await user.selectOptions(screen.getByLabelText('Temple'), screen.getByRole('option', { name: /Siddhivinayak/ }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/Couldn't load prasadam items/)

    setApiConfig({ failureRate: 0 })
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Modak')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
