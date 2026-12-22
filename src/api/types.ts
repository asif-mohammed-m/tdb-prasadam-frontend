export type Temple = {
  id: string
  name: string
  city: string
}

export type PrasadamItem = {
  id: string
  templeId: string
  name: string
  /** Price in INR */
  price: number
  active: boolean
}

export type Counter = {
  id: string
  templeId: string
  name: string
  location: string
}

export type OrderStatus = 'PLACED' | 'COLLECTED' | 'CANCELLED'

export type OrderLine = {
  itemId: string
  name: string
  /** Price snapshot taken when the order was placed */
  unitPrice: number
  quantity: number
}

export type Order = {
  id: string
  templeId: string
  counterId: string
  customerName: string
  phone: string
  /** YYYY-MM-DD */
  pickupDate: string
  lines: OrderLine[]
  total: number
  status: OrderStatus
  createdAt: string
  cancelledAt?: string
}

export type CreateOrderRequest = {
  templeId: string
  counterId: string
  customerName: string
  phone: string
  /** YYYY-MM-DD, today or later */
  pickupDate: string
  items: { itemId: string; quantity: number }[]
  /**
   * Optional. Sending the same key again returns the order that was already created
   * instead of creating a duplicate, so a retry after a failure is always safe.
   */
  idempotencyKey?: string
}

export type OrderQuery = {
  templeId?: string
  counterId?: string
  status?: OrderStatus
  /** Matches customer name, phone or order id (case-insensitive) */
  search?: string
  /** Partial match on the phone number (digits only) */
  phone?: string
  /** Pickup date range, inclusive, YYYY-MM-DD */
  pickupFrom?: string
  pickupTo?: string
  /** 1-based. Default 1 */
  page?: number
  /** Default 10, max 100 */
  pageSize?: number
}

export type Page<T> = {
  data: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number
  /** True for random/transient failures that are safe to retry */
  readonly retryable: boolean

  constructor(code: ApiErrorCode, message: string, status: number, retryable = false) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.retryable = retryable
  }
}
