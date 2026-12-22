import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { getOrders, resetMockDb, setApiConfig } from './api'
import App from './App'
import { localToday } from './lib/date'

function daysFromToday(n: number) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return localToday(d)
}

async function openTemple(name: RegExp, user = userEvent.setup()) {
  const select = await screen.findByLabelText('Temple')
  await waitFor(() => expect(select).toBeEnabled())
  await user.selectOptions(select, await screen.findByRole('option', { name }))
  await screen.findByLabelText('Search items')
  return user
}

const add = (user: ReturnType<typeof userEvent.setup>, item: string) =>
  user.click(screen.getByRole('button', { name: `Add ${item} to cart` }))

describe('cart and order form', () => {
  beforeEach(() => {
    localStorage.clear()
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 0, maxDelayMs: 5 })
  })

  it('2 Aravana at 100 and 1 Appam at 50 shows a total of 250', async () => {
    render(<App />)
    const user = await openTemple(/Sabarimala/)
    await add(user, 'Aravana Payasam')
    await add(user, 'Aravana Payasam')
    await add(user, 'Appam')

    const cart = screen.getByRole('region', { name: 'Cart' })
    expect(within(cart).getByText('Aravana Payasam')).toBeInTheDocument()
    expect(within(cart).getByText('Appam')).toBeInTheDocument()
    expect(within(cart).getByTestId('cart-total')).toHaveTextContent('₹250')
  })

  it('changes quantities and removes items', async () => {
    render(<App />)
    const user = await openTemple(/Sabarimala/)
    await add(user, 'Aravana Payasam')
    const cart = screen.getByRole('region', { name: 'Cart' })

    await user.click(within(cart).getByRole('button', { name: 'Increase quantity of Aravana Payasam' }))
    await user.click(within(cart).getByRole('button', { name: 'Increase quantity of Aravana Payasam' }))
    expect(within(cart).getByLabelText('Quantity of Aravana Payasam')).toHaveTextContent('3')
    expect(within(cart).getByTestId('cart-total')).toHaveTextContent('₹300')

    await user.click(within(cart).getByRole('button', { name: 'Decrease quantity of Aravana Payasam' }))
    expect(within(cart).getByTestId('cart-total')).toHaveTextContent('₹200')

    await user.click(within(cart).getByRole('button', { name: 'Remove Aravana Payasam' }))
    expect(within(cart).getByText(/cart is empty/)).toBeInTheDocument()
  })

  it('keeps the cart after a page refresh', async () => {
    const first = render(<App />)
    const user = await openTemple(/Sabarimala/)
    await add(user, 'Aravana Payasam')
    await add(user, 'Aravana Payasam')
    first.unmount() // simulates leaving the page

    render(<App />) // simulates reloading it
    const cart = screen.getByRole('region', { name: 'Cart' })
    expect(within(cart).getByText('Aravana Payasam')).toBeInTheDocument()
    expect(within(cart).getByLabelText('Quantity of Aravana Payasam')).toHaveTextContent('2')
    expect(within(cart).getByTestId('cart-total')).toHaveTextContent('₹200')
  })

  it('shows a message next to each invalid field and does not submit', async () => {
    render(<App />)
    const user = await openTemple(/Sabarimala/)
    await add(user, 'Aravana Payasam')
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    for (const [label, message] of [
      ['Name', 'Enter your name'],
      ['Phone number', 'Enter your phone number'],
      ['Collection counter', 'Choose a collection counter'],
      ['Collection date', 'Choose a collection date'],
    ]) {
      const field = screen.getByLabelText(label)
      expect(field).toHaveAttribute('aria-invalid', 'true')
      expect(field).toHaveAccessibleDescription(message)
    }
    expect((await getOrders({ pageSize: 100 })).total).toBe(54)
  })

  it('rejects a collection date in the past', async () => {
    render(<App />)
    const user = await openTemple(/Sabarimala/)
    await add(user, 'Aravana Payasam')

    fireEvent.change(screen.getByLabelText('Collection date'), { target: { value: daysFromToday(-1) } })
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    expect(screen.getByLabelText('Collection date')).toHaveAccessibleDescription('Collection date cannot be in the past')

    fireEvent.change(screen.getByLabelText('Collection date'), { target: { value: daysFromToday(1) } })
    expect(screen.getByLabelText('Collection date')).not.toHaveAttribute('aria-invalid')
  })

  it('places a valid order, shows a confirmation and empties the cart', async () => {
    render(<App />)
    const user = await openTemple(/Sabarimala/)
    await add(user, 'Aravana Payasam')
    await add(user, 'Appam')

    await user.type(screen.getByLabelText('Name'), 'Asha Rao')
    await user.type(screen.getByLabelText('Phone number'), '9876543210')
    const counter = screen.getByLabelText('Collection counter')
    await waitFor(() => expect(counter).toBeEnabled())
    await user.selectOptions(counter, await screen.findByRole('option', { name: /Sannidhanam/ }))
    fireEvent.change(screen.getByLabelText('Collection date'), { target: { value: daysFromToday(2) } })
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    const confirmation = await screen.findByRole('region', { name: 'Order confirmation' })
    expect(confirmation).toHaveTextContent('₹150')
    expect(localStorage.getItem('preorder.cart.v1')).toBeNull()

    const orders = await getOrders({ search: 'Asha Rao' })
    expect(orders.total).toBe(1)
    expect(orders.data[0].lines.map((l) => l.name).sort()).toEqual(['Appam', 'Aravana Payasam'])
  })

  it('asks before replacing a cart from another temple', async () => {
    render(<App />)
    const user = await openTemple(/Sabarimala/)
    await add(user, 'Aravana Payasam')

    await user.selectOptions(screen.getByLabelText('Temple'), screen.getByRole('option', { name: /Siddhivinayak/ }))
    await screen.findByText('Modak')
    await add(user, 'Modak')
    expect(screen.getByRole('alert')).toHaveTextContent(/Start a new cart with\s+Modak/)
    // Cart is untouched until confirmed
    expect(within(screen.getByRole('region', { name: 'Cart' })).getByText('Aravana Payasam')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start new cart' }))
    const cart = screen.getByRole('region', { name: 'Cart' })
    expect(within(cart).getByText('Modak')).toBeInTheDocument()
    expect(within(cart).queryByText('Aravana Payasam')).not.toBeInTheDocument()
  })
})
