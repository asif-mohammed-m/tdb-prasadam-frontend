import { localToday } from '../lib/date.ts'
import { buildSeed } from './seed.ts'
import {
  ApiError,
  type Counter,
  type CreateOrderRequest,
  type Order,
  type OrderQuery,
  type Page,
  type PrasadamItem,
  type Temple,
} from './types.ts'

/* ------------------------------ configuration ----------------------------- */

export type MockApiConfig = {
  /** Probability (0..1) that any call fails with a transient error. Default 0.1 */
  failureRate: number
  /** Minimum simulated latency in ms. Default 200 */
  minDelayMs: number
  /** Maximum simulated latency in ms. Default 1000 */
  maxDelayMs: number
}

const config: MockApiConfig = { failureRate: 0.1, minDelayMs: 200, maxDelayMs: 1000 }

export function setApiConfig(patch: Partial<MockApiConfig>) {
  Object.assign(config, patch)
}

export function getApiConfig(): Readonly<MockApiConfig> {
  return { ...config }
}

/* ------------------------------ in-memory data ---------------------------- */

const db = buildSeed()
let orderSeq = 1000 + db.orders.length
/** idempotency key -> the order it created and a fingerprint of the request */
const idempotency = new Map<string, { fingerprint: string; orderId: string }>()

/** Reset the in-memory database back to the seed data (handy for tests). */
export function resetMockDb() {
  const fresh = buildSeed()
  db.temples = fresh.temples
  db.items = fresh.items
  db.counters = fresh.counters
  db.orders = fresh.orders
  orderSeq = 1000 + fresh.orders.length
  idempotency.clear()
}

/* --------------------------------- helpers -------------------------------- */

const clone = <T,>(v: T): T => structuredClone(v)

/** Simulates a network round trip: waits, then maybe fails, else runs the handler. */
async function call<T>(handler: () => T): Promise<T> {
  const { minDelayMs, maxDelayMs, failureRate } = config
  const delay = minDelayMs + Math.random() * Math.max(0, maxDelayMs - minDelayMs)
  await new Promise((resolve) => setTimeout(resolve, delay))

  if (Math.random() < failureRate) {
    // Failures happen before the handler runs, so they never half-apply a write.
    if (Math.random() < 0.5) {
      throw new ApiError('NETWORK_ERROR', 'Network request failed. Please try again.', 0, true)
    }
    throw new ApiError('SERVER_ERROR', 'Service temporarily unavailable.', 503, true)
  }
  return clone(handler())
}

function requireTemple(templeId: string): Temple {
  const t = db.temples.find((x) => x.id === templeId)
  if (!t) throw new ApiError('NOT_FOUND', `Temple "${templeId}" not found`, 404)
  return t
}

const todayStr = () => localToday()

/* ----------------------------------- API ---------------------------------- */

export function getTemples(): Promise<Temple[]> {
  return call(() => db.temples)
}

export function getItems(templeId: string): Promise<PrasadamItem[]> {
  return call(() => {
    requireTemple(templeId)
    return db.items.filter((i) => i.templeId === templeId)
  })
}

export function getCounters(templeId: string): Promise<Counter[]> {
  return call(() => {
    requireTemple(templeId)
    return db.counters.filter((c) => c.templeId === templeId)
  })
}

export function createOrder(request: CreateOrderRequest): Promise<Order> {
  return call(() => {
    const invalid = (msg: string) => new ApiError('VALIDATION', msg, 400)

    const { idempotencyKey, ...payload } = request
    const fingerprint = JSON.stringify(payload)
    if (idempotencyKey) {
      const previous = idempotency.get(idempotencyKey)
      if (previous) {
        if (previous.fingerprint !== fingerprint) {
          throw new ApiError('CONFLICT', 'This request key was already used for a different order', 409)
        }
        const existing = db.orders.find((o) => o.id === previous.orderId)
        if (existing) return existing // replay: same order, no duplicate
      }
    }

    requireTemple(request.templeId)
    const counter = db.counters.find((c) => c.id === request.counterId)
    if (!counter || counter.templeId !== request.templeId) {
      throw invalid('Counter does not belong to this temple')
    }
    if (!request.customerName?.trim()) throw invalid('Customer name is required')
    if (!/^\d{10}$/.test(request.phone ?? '')) throw invalid('Phone must be 10 digits')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(request.pickupDate ?? '') || request.pickupDate < todayStr()) {
      throw invalid('Pickup date must be today or later (YYYY-MM-DD)')
    }
    if (!Array.isArray(request.items) || request.items.length === 0) {
      throw invalid('An order needs at least one item')
    }

    // Merge duplicate item ids, then validate each line.
    const qtyById = new Map<string, number>()
    for (const { itemId, quantity } of request.items) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        throw invalid('Quantity must be a whole number between 1 and 50')
      }
      qtyById.set(itemId, (qtyById.get(itemId) ?? 0) + quantity)
    }

    const lines = [...qtyById].map(([itemId, quantity]) => {
      const item = db.items.find((i) => i.id === itemId && i.templeId === request.templeId)
      if (!item) throw invalid(`Item "${itemId}" not found for this temple`)
      if (!item.active) throw new ApiError('CONFLICT', `"${item.name}" is not available`, 409)
      return { itemId, name: item.name, unitPrice: item.price, quantity }
    })

    const order: Order = {
      id: `ORD-${++orderSeq}`,
      templeId: request.templeId,
      counterId: request.counterId,
      customerName: request.customerName.trim(),
      phone: request.phone,
      pickupDate: request.pickupDate,
      lines,
      total: lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      status: 'PLACED',
      createdAt: new Date().toISOString(),
    }
    db.orders.push(order)
    if (idempotencyKey) idempotency.set(idempotencyKey, { fingerprint, orderId: order.id })
    return order
  })
}

export function getOrders(query: OrderQuery = {}): Promise<Page<Order>> {
  return call(() => {
    const pageSize = Math.min(100, Math.max(1, Math.floor(query.pageSize ?? 10)))
    const search = query.search?.trim().toLowerCase()

    const matches = db.orders
      .filter((o) => !query.templeId || o.templeId === query.templeId)
      .filter((o) => !query.counterId || o.counterId === query.counterId)
      .filter((o) => !query.status || o.status === query.status)
      .filter((o) => !query.phone || o.phone.includes(query.phone))
      .filter((o) => !query.pickupFrom || o.pickupDate >= query.pickupFrom)
      .filter((o) => !query.pickupTo || o.pickupDate <= query.pickupTo)
      .filter(
        (o) =>
          !search ||
          o.customerName.toLowerCase().includes(search) ||
          o.phone.includes(search) ||
          o.id.toLowerCase().includes(search),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) // newest first

    const total = matches.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(Math.max(1, Math.floor(query.page ?? 1)), totalPages)
    return {
      data: matches.slice((page - 1) * pageSize, page * pageSize),
      page,
      pageSize,
      total,
      totalPages,
    }
  })
}

export function cancelOrder(orderId: string): Promise<Order> {
  return call(() => {
    const order = db.orders.find((o) => o.id === orderId)
    if (!order) throw new ApiError('NOT_FOUND', `Order "${orderId}" not found`, 404)
    if (order.status === 'CANCELLED') throw new ApiError('CONFLICT', 'Order is already cancelled', 409)
    if (order.status === 'COLLECTED') {
      throw new ApiError('CONFLICT', 'Order has already been collected and cannot be cancelled', 409)
    }
    order.status = 'CANCELLED'
    order.cancelledAt = new Date().toISOString()
    return order
  })
}
