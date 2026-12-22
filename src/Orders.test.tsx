import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { getApiConfig, getOrders, resetMockDb, setApiConfig, type Order } from './api'
import App from './App'

/** Reads from the mock API without being hit by a failure rate a test turned up. */
async function apiOrders(query: Parameters<typeof getOrders>[0]) {
  const { failureRate } = getApiConfig()
  setApiConfig({ failureRate: 0 })
  try {
    return await getOrders({ pageSize: 100, ...query })
  } finally {
    setApiConfig({ failureRate })
  }
}

const bodyRows = () => screen.getAllByRole('row').slice(1) // drop the header row
const pageLabel = (n: number, of: number) => screen.findByText(`Page ${n} of ${of}`)

async function openOrders(hash = '#/orders') {
  window.location.hash = hash
  const view = render(<App />)
  await screen.findByRole('table')
  return view
}

describe('staff orders list', () => {
  beforeEach(() => {
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 0, maxDelayMs: 5 })
  })

  it('lists orders with collection date, devotee, items, total and status, 10 per page', async () => {
    await openOrders()
    expect(bodyRows()).toHaveLength(10)

    const newest = (await apiOrders({})).data[0]
    const row = screen.getByRole('row', { name: new RegExp(newest.id) })
    expect(row).toHaveTextContent(newest.customerName)
    expect(row).toHaveTextContent(newest.pickupDate)
    expect(row).toHaveTextContent(newest.lines[0].name)
    expect(row).toHaveTextContent(/₹[\d,]+/)
    expect(within(row).getByText(/^(Placed|Collected|Cancelled)$/)).toBeInTheDocument()
    expect(screen.getByText('Showing 1–10 of 54 orders')).toBeInTheDocument()
  })

  it('pages through the orders', async () => {
    const user = userEvent.setup()
    await openOrders()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await pageLabel(2, 6)
    expect(screen.getByText('Showing 11–20 of 54 orders')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
  })

  it('filtering by status shows only matching orders and goes back to page 1', async () => {
    const user = userEvent.setup()
    await openOrders()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await pageLabel(2, 6)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await pageLabel(3, 6)

    await user.selectOptions(screen.getByLabelText('Status'), 'COLLECTED')

    const collected = (await apiOrders({ status: 'COLLECTED' })).total
    await pageLabel(1, Math.ceil(collected / 10))
    for (const row of bodyRows()) expect(within(row).getByText('Collected')).toBeInTheDocument()
    expect(window.location.hash).not.toMatch(/page=/)
  })

  it('refreshing keeps the filter and the current page', async () => {
    const user = userEvent.setup()
    const first = await openOrders()
    await user.selectOptions(screen.getByLabelText('Status'), 'COLLECTED')
    const totalPages = Math.ceil((await apiOrders({ status: 'COLLECTED' })).total / 10)
    await pageLabel(1, totalPages)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await pageLabel(2, totalPages)
    expect(window.location.hash).toMatch(/status=COLLECTED/)
    expect(window.location.hash).toMatch(/page=2/)

    first.unmount() // leave the page ...
    render(<App />) // ... and load it again from the same URL

    await pageLabel(2, totalPages)
    expect(screen.getByLabelText('Status')).toHaveValue('COLLECTED')
    for (const row of bodyRows()) expect(within(row).getByText('Collected')).toBeInTheDocument()
  })

  it('searches by phone number', async () => {
    const user = userEvent.setup()
    await openOrders()
    const target = (await apiOrders({})).data[5]

    await user.type(screen.getByLabelText('Phone number'), target.phone)

    await waitFor(() => expect(bodyRows().length).toBeLessThan(10))
    expect(screen.getAllByText(target.phone).length).toBeGreaterThan(0)
    for (const row of bodyRows()) expect(row).toHaveTextContent(target.phone)
    expect(window.location.hash).toMatch(new RegExp(`phone=${target.phone}`))
  })

  it('filters by collection date', async () => {
    await openOrders()
    const target = (await apiOrders({})).data[0]
    fireEvent.change(screen.getByLabelText('Collection date'), { target: { value: target.pickupDate } })

    await waitFor(() => expect(window.location.hash).toMatch(`date=${target.pickupDate}`))
    await waitFor(() => {
      for (const row of bodyRows()) expect(row).toHaveTextContent(target.pickupDate)
    })
    expect(await screen.findByText(new RegExp(`of ${(await apiOrders({ pickupFrom: target.pickupDate, pickupTo: target.pickupDate })).total} orders`))).toBeInTheDocument()
  })

  it('shows an empty state with a way to clear filters', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/orders?phone=1234567890'
    render(<App />)
    expect(await screen.findByText('No orders match these filters.')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })

  it('shows an error with retry when loading fails', async () => {
    window.location.hash = '#/orders'
    setApiConfig({ failureRate: 1 })
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/Couldn't load orders/)

    setApiConfig({ failureRate: 0 })
    await userEvent.setup().click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })
})

describe('cancelling an order', () => {
  let target: Order

  beforeEach(async () => {
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 0, maxDelayMs: 5 })
    target = (await apiOrders({ status: 'PLACED' })).data[0]
  })

  const rowOf = () => screen.getByRole('row', { name: new RegExp(target.id) })

  it('asks for confirmation, and keeping the order changes nothing', async () => {
    const user = userEvent.setup()
    await openOrders('#/orders?status=PLACED')
    await user.click(screen.getByRole('button', { name: `Cancel order ${target.id}` }))

    const dialog = screen.getByRole('dialog', { name: `Cancel order ${target.id}?` })
    await user.click(within(dialog).getByRole('button', { name: 'Keep order' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(rowOf()).getByText('Placed')).toBeInTheDocument()
    expect((await apiOrders({ search: target.id })).data[0].status).toBe('PLACED')
  })

  it('shows the order as cancelled without reloading the page', async () => {
    const user = userEvent.setup()
    await openOrders('#/orders?status=PLACED')
    await user.click(screen.getByRole('button', { name: `Cancel order ${target.id}` }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, cancel order' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(within(rowOf()).getByText('Cancelled')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: `Cancel order ${target.id}` })).not.toBeInTheDocument()
    expect((await apiOrders({ search: target.id })).data[0].status).toBe('CANCELLED')
  })

  it('keeps the dialog open on failure and succeeds on retry', async () => {
    const user = userEvent.setup()
    await openOrders('#/orders?status=PLACED')
    await user.click(screen.getByRole('button', { name: `Cancel order ${target.id}` }))
    const dialog = screen.getByRole('dialog')

    setApiConfig({ failureRate: 1 })
    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel order' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
    expect(within(rowOf()).getByText('Placed')).toBeInTheDocument()

    setApiConfig({ failureRate: 0 })
    await user.click(within(dialog).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(within(rowOf()).getByText('Cancelled')).toBeInTheDocument()
  })

  it('only offers Cancel on placed orders', async () => {
    await openOrders('#/orders?status=COLLECTED')
    expect(screen.queryByRole('button', { name: /^Cancel order/ })).not.toBeInTheDocument()
  })
})
