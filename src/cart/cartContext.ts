import { createContext, type Dispatch } from 'react'
import type { CartAction, CartState } from './cartState.ts'

export type CartContextValue = { cart: CartState; dispatch: Dispatch<CartAction> }

export const CartContext = createContext<CartContextValue | null>(null)
