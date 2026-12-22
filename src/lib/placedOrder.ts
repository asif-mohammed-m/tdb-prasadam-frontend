import type { Order } from '../api'

/** What the confirmation screen needs: the order plus the human-readable counter. */
export type PlacedOrder = { order: Order; counterName: string; counterLocation: string }
