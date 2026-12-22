import { createContext, type Dispatch } from 'react'
import type { CartAction, CartState } from './cartState.ts'

export type CartContextValue = {
  cart: CartState
  dispatch: Dispatch<CartAction>
  /** True while an order is being submitted: the cart must not change underneath it. */
  locked: boolean
  setLocked: (locked: boolean) => void
}

export const CartContext = createContext<CartContextValue | null>(null)
