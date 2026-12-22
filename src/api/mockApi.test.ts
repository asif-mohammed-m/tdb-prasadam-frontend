import { beforeEach, describe, expect, it } from 'vitest'
import { ApiError, createOrder, getOrders, resetMockDb, setApiConfig, type CreateOrderRequest } from './index'
import { localToday } from '../lib/date'

const request: CreateOrderRequest = {
  templeId: 't4',
  counterId: 't4-c1',
  customerName: 'Asha Rao',
  phone: '9876543210',
  pickupDate: localToday(),
  items: [{ itemId: 't4-i1', quantity: 2 }],
}

describe('createOrder idempotency', () => {
  beforeEach(() => {
    resetMockDb()
    setApiConfig({ failureRate: 0, minDelayMs: 0, maxDelayMs: 1 })
  })

  it('returns the same order when the same key is sent again', async () => {
    const first = await createOrder({ ...request, idempotencyKey: 'k1' })
    const again = await createOrder({ ...request, idempotencyKey: 'k1' })
    expect(again.id).toBe(first.id)
    expect((await getOrders({ search: 'Asha Rao' })).total).toBe(1)
  })

  it('rejects a reused key with a different order', async () => {
    await createOrder({ ...request, idempotencyKey: 'k1' })
    const err = await createOrder({ ...request, items: [{ itemId: 't4-i2', quantity: 1 }], idempotencyKey: 'k1' }).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('CONFLICT')
  })

  it('creates separate orders when no key is given', async () => {
    const a = await createOrder(request)
    const b = await createOrder(request)
    expect(a.id).not.toBe(b.id)
  })
})
