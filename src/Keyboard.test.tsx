import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { getOrders, resetMockDb, setApiConfig } from './api'
import App from './App'
import { localToday } from './lib/date'

type User = ReturnType<typeof userEvent.setup>

/**
 * Presses Tab until `target` has focus. If it can't be reached, the flow isn't keyboard
 * accessible, so the test fails. Nothing here uses a mouse: only Tab, Enter, Space, Escape and typing.
 * The one exception is choosing an option in a native <select> / date field, which user-event
 * can't drive with arrow keys, so those use a change event (browsers do this with the arrow keys).
 */
async function tabTo(user: User, target: () => HTMLElement, max = 80) {
  for (let i = 0; i < max; i++) {
    if (document.activeElement === target()) return
    await user.tab()
  }
  throw new Error(`Could not reach ${target().outerHTML.slice(0, 80)} using Tab`)
}

describe('keyboard-only walkthrough', () => {
  beforeEach(() => {
    localStorage.clear()
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 0, maxDelayMs: 5 })
  })

  it('orders prasadam from start to confirmation without a mouse', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1. First Tab stop is the skip link
    await user.tab()
    expect(screen.getByRole('button', { name: 'Skip to main content' })).toHaveFocus()

    // 2. Choose a temple
    const temple = screen.getByLabelText('Temple')
    await waitFor(() => expect(temple).toBeEnabled())
    await tabTo(user, () => temple)
    fireEvent.change(temple, { target: { value: 't4' } })
    await screen.findByText('Aravana Payasam')

    // 3. Search
    await tabTo(user, () => screen.getByLabelText('Search items'))
    await user.keyboard('ara')
    expect(screen.queryByText('Unniyappam')).not.toBeInTheDocument()
    await user.keyboard('{Control>}a{/Control}{Backspace}')
    expect(await screen.findByText('Unniyappam')).toBeInTheDocument()

    // 4. Add to cart with Enter, then with Space
    const add = () => screen.getByRole('button', { name: 'Add Aravana Payasam to cart' })
    await tabTo(user, add)
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('₹200')

    // 5. Change the quantity by typing, then with the stepper buttons
    const qty = () => screen.getByLabelText('Quantity of Aravana Payasam')
    await tabTo(user, qty)
    await user.keyboard('{Control>}a{/Control}3')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('₹300')
    await tabTo(user, () => screen.getByRole('button', { name: 'Decrease quantity of Aravana Payasam' }))
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('₹200')

    // 6. Fill in the form
    await tabTo(user, () => screen.getByLabelText('Name'))
    await user.keyboard('Asha Rao')
    await tabTo(user, () => screen.getByLabelText('Phone number'))
    await user.keyboard('9876543210')
    const counter = screen.getByLabelText('Collection counter')
    await waitFor(() => expect(counter).toBeEnabled())
    await tabTo(user, () => counter)
    fireEvent.change(counter, { target: { value: 't4-c1' } })
    await tabTo(user, () => screen.getByLabelText('Collection date'))
    fireEvent.change(screen.getByLabelText('Collection date'), { target: { value: localToday() } })

    // 7. Place the order
    await tabTo(user, () => screen.getByRole('button', { name: 'Place order' }))
    await user.keyboard('{Enter}')

    // 8. Focus lands on the confirmation, and the flow can be restarted by keyboard
    const confirmation = await screen.findByRole('region', { name: 'Order confirmation' })
    expect(within(confirmation).getByRole('heading', { name: /Order placed/ })).toHaveFocus()
    expect(within(confirmation).getByText(/^ORD-\d+$/)).toBeInTheDocument()
    await tabTo(user, () => within(confirmation).getByRole('button', { name: 'Place another order' }))
    await user.keyboard('{Enter}')
    expect(screen.getByText(/cart is empty/)).toBeInTheDocument()
  })

  it('reports form errors by keyboard and lets you jump to each problem', async () => {
    const user = userEvent.setup()
    render(<App />)
    const temple = screen.getByLabelText('Temple')
    await waitFor(() => expect(temple).toBeEnabled())
    fireEvent.change(temple, { target: { value: 't4' } })
    await screen.findByText('Aravana Payasam')
    await tabTo(user, () => screen.getByRole('button', { name: 'Add Aravana Payasam to cart' }))
    await user.keyboard('{Enter}')

    await tabTo(user, () => screen.getByRole('button', { name: 'Place order' }))
    await user.keyboard('{Enter}')

    const summary = screen.getByRole('group', { name: /There are 4 problems/ })
    expect(summary).toHaveFocus() // announced and ready to act on

    await user.tab() // first problem link
    expect(screen.getByRole('button', { name: 'Enter your name' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('Name')).toHaveFocus()
  })

  it('removing an item by keyboard keeps focus inside the cart', async () => {
    const user = userEvent.setup()
    render(<App />)
    const temple = screen.getByLabelText('Temple')
    await waitFor(() => expect(temple).toBeEnabled())
    fireEvent.change(temple, { target: { value: 't4' } })
    await screen.findByText('Appam')
    await tabTo(user, () => screen.getByRole('button', { name: 'Add Appam to cart' }))
    await user.keyboard('{Enter}')
    await tabTo(user, () => screen.getByRole('button', { name: 'Remove Appam' }))
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Your cart' })).toHaveFocus()
  })

  it('cancels an order by keyboard: dialog traps focus, Escape closes, focus moves to the row', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/orders?status=PLACED'
    render(<App />)
    await screen.findByRole('table')
    const first = screen.getAllByRole('button', { name: /^Cancel order/ })[0]
    const id = first.getAttribute('aria-label')!.replace('Cancel order ', '')

    await tabTo(user, () => first)
    await user.keyboard('{Enter}')
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Keep order' })).toHaveFocus() // safe default

    await user.tab()
    expect(within(dialog).getByRole('button', { name: 'Yes, cancel order' })).toHaveFocus()
    await user.tab() // wraps instead of escaping the dialog
    expect(within(dialog).getByRole('button', { name: 'Keep order' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(first).toHaveFocus()

    await user.keyboard('{Enter}')
    await user.tab()
    await user.keyboard('{Enter}')
    const row = await screen.findByRole('row', { name: new RegExp(id) })
    await waitFor(() => expect(within(row).getByText('Cancelled')).toBeInTheDocument())
    expect(row).toHaveFocus()

    expect((await getOrders({ search: id })).data[0].status).toBe('CANCELLED')
  })

  it('moves focus to the page content when navigating with the menu', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.tab() // skip link
    await tabTo(user, () => screen.getByRole('link', { name: 'Staff: Orders' }))
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Orders' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveFocus()
    expect(document.title).toBe('Staff orders · Prasadam Pre-Order')
  })
})
