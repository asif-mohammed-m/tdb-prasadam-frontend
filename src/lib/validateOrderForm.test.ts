import { describe, expect, it } from 'vitest'
import { validateOrderForm } from './validateOrderForm'

const valid = { customerName: 'Asha Rao', phone: '9876543210', counterId: 't4-c1', pickupDate: '2026-12-25' }
const today = '2026-12-22'

describe('validateOrderForm', () => {
  it('accepts a valid form', () => {
    expect(validateOrderForm(valid, today)).toEqual({})
  })

  it('accepts today but rejects a past collection date', () => {
    expect(validateOrderForm({ ...valid, pickupDate: today }, today)).toEqual({})
    expect(validateOrderForm({ ...valid, pickupDate: '2026-12-21' }, today).pickupDate).toMatch(/past/)
  })

  it('reports each invalid field separately', () => {
    const errors = validateOrderForm({ customerName: ' ', phone: '123', counterId: '', pickupDate: '2026-02-31' }, today)
    expect(Object.keys(errors).sort()).toEqual(['counterId', 'customerName', 'phone', 'pickupDate'])
  })
})
