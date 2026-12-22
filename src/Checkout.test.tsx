import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { getApiConfig, getOrders, resetMockDb, setApiConfig } from './api'
import App from './App'
import { localToday } from './lib/date'

const BASE_ORDERS = 54

async function fillOrderForm() {
  const user = userEvent.setup()
  render(<App />)
  const temple = await screen.findByLabelText('Temple')
  await waitFor(() => expect(temple).toBeEnabled())
  await user.selectOptions(temple, await screen.findByRole('option', { name: /Sabarimala/ }))
  await screen.findByLabelText('Search items')
  await user.click(screen.getByRole('button', { name: 'Add Aravana Payasam to cart' }))
  await user.click(screen.getByRole('button', { name: 'Add Aravana Payasam to cart' }))
  await user.click(screen.getByRole('button', { name: 'Add Appam to cart' }))

  await user.type(screen.getByLabelText('Name'), 'Asha Rao')
  await user.type(screen.getByLabelText('Phone number'), '9876543210')
  const counter = screen.getByLabelText('Collection counter')
  await waitFor(() => expect(counter).toBeEnabled())
  await user.selectOptions(counter, await screen.findByRole('option', { name: /Malikappuram/ }))
  fireEvent.change(screen.getByLabelText('Collection date'), { target: { value: localToday() } })
  return user
}

/** Counts orders without being hit by the failure rate a test may have turned up. */
async function orderCount() {
  const { failureRate } = getApiConfig()
  setApiConfig({ failureRate: 0 })
  try {
    return (await getOrders({ pageSize: 100 })).total
  } finally {
    setApiConfig({ failureRate })
  }
}

describe('placing the order', () => {
  beforeEach(() => {
    localStorage.clear()
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 40, maxDelayMs: 40 })
  })

  it('double clicking Place order creates exactly one order', async () => {
    const user = await fillOrderForm()
    await user.dblClick(screen.getByRole('button', { name: 'Place order' }))

    await screen.findByRole('region', { name: 'Order confirmation' })
    expect(await orderCount()).toBe(BASE_ORDERS + 1)
  })

  it('pressing Enter twice also creates exactly one order', async () => {
    const user = await fillOrderForm()
    await user.click(screen.getByLabelText('Name'))
    await user.keyboard('{Enter}{Enter}')

    await screen.findByRole('region', { name: 'Order confirmation' })
    expect(await orderCount()).toBe(BASE_ORDERS + 1)
  })

  it('locks the button and the cart while the order is being placed', async () => {
    const user = await fillOrderForm()
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    expect(screen.getByRole('button', { name: 'Placing order…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add Appam to cart' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove Appam' })).toBeDisabled()
    await screen.findByRole('region', { name: 'Order confirmation' })
  })

  it('shows order number, collection counter and total, and empties the cart', async () => {
    const user = await fillOrderForm()
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    const confirmation = await screen.findByRole('region', { name: 'Order confirmation' })
    expect(within(confirmation).getByText(/^ORD-\d+$/)).toBeInTheDocument()
    expect(confirmation).toHaveTextContent('Malikappuram Counter')
    expect(within(confirmation).getByTestId('confirmation-total')).toHaveTextContent('₹250')
    expect(screen.queryByRole('region', { name: 'Cart' })).not.toBeInTheDocument()
    expect(localStorage.getItem('preorder.cart.v1')).toBeNull()

    // After "Place another order" the cart is empty
    await user.click(within(confirmation).getByRole('button', { name: 'Place another order' }))
    expect(screen.getByText(/cart is empty/)).toBeInTheDocument()
  })

  it('keeps the cart and form after a failure, and a retry succeeds with a single order', async () => {
    const user = await fillOrderForm()
    setApiConfig({ failureRate: 1 })
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/Couldn't place your order/)

    // Cart and form are unchanged
    const cart = screen.getByRole('region', { name: 'Cart' })
    expect(within(cart).getByTestId('cart-total')).toHaveTextContent('₹250')
    expect(within(cart).getByLabelText('Quantity of Aravana Payasam')).toHaveTextContent('2')
    expect(screen.getByLabelText('Name')).toHaveValue('Asha Rao')
    expect(screen.getByLabelText('Phone number')).toHaveValue('9876543210')
    expect(screen.getByLabelText('Collection counter')).toHaveDisplayValue(/Malikappuram/)
    expect(screen.getByLabelText('Collection date')).toHaveValue(localToday())
    expect(screen.getByRole('button', { name: 'Place order' })).toBeEnabled()
    expect(await orderCount()).toBe(BASE_ORDERS)

    // Retry works
    setApiConfig({ failureRate: 0 })
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    await screen.findByRole('region', { name: 'Order confirmation' })
    expect(await orderCount()).toBe(BASE_ORDERS + 1)
  })

  it('can also retry with the Place order button after a failure', async () => {
    const user = await fillOrderForm()
    setApiConfig({ failureRate: 1 })
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    await screen.findByRole('alert')

    setApiConfig({ failureRate: 0 })
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    await screen.findByRole('region', { name: 'Order confirmation' })
    expect(await orderCount()).toBe(BASE_ORDERS + 1)
  })
})
