export type CartLine = { itemId: string; name: string; unitPrice: number; quantity: number }

/** A cart holds items from one temple only, because an order belongs to one temple. */
export type CartState = { templeId: string | null; templeName: string; lines: CartLine[] }

export const MAX_QUANTITY = 50
export const emptyCart: CartState = { templeId: null, templeName: '', lines: [] }

export type CartAction =
  | {
      type: 'add'
      templeId: string
      templeName: string
      item: { id: string; name: string; price: number }
    }
  | { type: 'setQuantity'; itemId: string; quantity: number }
  | { type: 'remove'; itemId: string }
  | { type: 'clear' }

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'add': {
      const { templeId, templeName, item } = action
      // Adding from a different temple starts a fresh cart.
      const base = state.templeId === templeId ? state : { templeId, templeName, lines: [] }
      const existing = base.lines.find((l) => l.itemId === item.id)
      const lines = existing
        ? base.lines.map((l) =>
            l.itemId === item.id ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + 1) } : l,
          )
        : [...base.lines, { itemId: item.id, name: item.name, unitPrice: item.price, quantity: 1 }]
      return { ...base, lines }
    }
    case 'setQuantity': {
      if (!Number.isInteger(action.quantity)) return state
      const quantity = Math.min(MAX_QUANTITY, Math.max(1, action.quantity))
      return {
        ...state,
        lines: state.lines.map((l) => (l.itemId === action.itemId ? { ...l, quantity } : l)),
      }
    }
    case 'remove': {
      const lines = state.lines.filter((l) => l.itemId !== action.itemId)
      return lines.length ? { ...state, lines } : emptyCart
    }
    case 'clear':
      return emptyCart
  }
}

export const cartTotal = (cart: CartState) =>
  cart.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)

export const cartCount = (cart: CartState) => cart.lines.reduce((sum, l) => sum + l.quantity, 0)

/* ------------------------------- persistence ------------------------------ */

const STORAGE_KEY = 'preorder.cart.v1'

function isCartState(v: unknown): v is CartState {
  if (typeof v !== 'object' || v === null) return false
  const c = v as Record<string, unknown>
  return (
    (typeof c.templeId === 'string' || c.templeId === null) &&
    typeof c.templeName === 'string' &&
    Array.isArray(c.lines) &&
    c.lines.every((l) => {
      const line = l as Record<string, unknown>
      return (
        typeof line?.itemId === 'string' &&
        typeof line.name === 'string' &&
        typeof line.unitPrice === 'number' &&
        Number.isInteger(line.quantity) &&
        (line.quantity as number) >= 1 &&
        (line.quantity as number) <= MAX_QUANTITY
      )
    })
  )
}

/** Reads the saved cart. Anything missing, corrupt or unavailable yields an empty cart. */
export function loadCart(): CartState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyCart
    const parsed: unknown = JSON.parse(raw)
    return isCartState(parsed) && parsed.lines.length > 0 && parsed.templeId ? parsed : emptyCart
  } catch {
    return emptyCart
  }
}

export function saveCart(cart: CartState) {
  try {
    if (cart.lines.length === 0) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
  } catch {
    // Storage full or blocked (e.g. private mode): the cart still works for this visit.
  }
}
