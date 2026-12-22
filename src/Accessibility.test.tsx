import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetMockDb, setApiConfig } from './api'
import App from './App'
import { localToday } from './lib/date'
import { expectNoA11yViolations } from './test/axe'

async function shopWithCart() {
  const user = userEvent.setup()
  render(<App />)
  const temple = await screen.findByLabelText('Temple')
  await waitFor(() => expect(temple).toBeEnabled())
  await user.selectOptions(temple, await screen.findByRole('option', { name: /Sabarimala/ }))
  await user.click(await screen.findByRole('button', { name: 'Add Aravana Payasam to cart' }))
  return user
}

describe('accessibility (axe-core, no violations)', () => {
  beforeEach(() => {
    localStorage.clear()
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 0, maxDelayMs: 5 })
  })

  it('home screen', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByLabelText('Temple')).toBeEnabled())
    await expectNoA11yViolations()
  })

  it('items list, cart and order form', async () => {
    await shopWithCart()
    await expectNoA11yViolations()
  })

  it('order form showing validation errors', async () => {
    const user = await shopWithCart()
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    expect(screen.getByRole('group', { name: /4 problems/ })).toBeInTheDocument()
    await expectNoA11yViolations()
  })

  it('order confirmation', async () => {
    const user = await shopWithCart()
    await user.type(screen.getByLabelText('Name'), 'Asha Rao')
    await user.type(screen.getByLabelText('Phone number'), '9876543210')
    const counter = screen.getByLabelText('Collection counter')
    await waitFor(() => expect(counter).toBeEnabled())
    await user.selectOptions(counter, await screen.findByRole('option', { name: /Sannidhanam/ }))
    fireEvent.change(screen.getByLabelText('Collection date'), { target: { value: localToday() } })
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    await screen.findByRole('region', { name: 'Order confirmation' })
    await expectNoA11yViolations()
  })

  it('staff orders screen and the cancel dialog', async () => {
    window.location.hash = '#/orders'
    render(<App />)
    await screen.findAllByRole('row')
    await screen.findByText(/Showing 1–10/)
    await expectNoA11yViolations()

    const user = userEvent.setup()
    await user.click(screen.getAllByRole('button', { name: /^Cancel order/ })[0])
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await expectNoA11yViolations()
  })

  it('every form field can be found by its label', async () => {
    const user = await shopWithCart()
    for (const label of ['Temple', 'Search items', 'Quantity of Aravana Payasam', 'Name', 'Phone number', 'Collection counter', 'Collection date']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
    await user.click(screen.getByRole('link', { name: 'Staff: Orders' }))
    for (const label of ['Phone number', 'Status', 'Collection date']) {
      expect(await screen.findByLabelText(label)).toBeInTheDocument()
    }
  })

  it('announces errors: next to the field, in a summary, and when leaving a field', async () => {
    const user = await shopWithCart()
    const name = screen.getByLabelText('Name')

    // Leaving a field empty announces its error straight away
    await user.click(name)
    await user.tab()
    expect(await within(name.parentElement!).findByRole('alert')).toHaveTextContent('Enter your name')
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription('Enter your name')

    // Submitting shows a summary that takes focus, with a button for each problem
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    const summary = screen.getByRole('group', { name: /There are 4 problems/ })
    expect(summary).toHaveFocus()
    await user.click(within(summary).getByRole('button', { name: 'Choose a collection counter' }))
    expect(screen.getByLabelText('Collection counter')).toHaveFocus()
  })
})
