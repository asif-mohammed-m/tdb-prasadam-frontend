import { useEffect, useReducer, useState, type ReactNode } from 'react'
import { CartContext } from './cartContext.ts'
import { cartReducer, loadCart, saveCart } from './cartState.ts'

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, dispatch] = useReducer(cartReducer, undefined, loadCart)
  const [locked, setLocked] = useState(false)

  // Persist every change so the cart survives a page refresh.
  useEffect(() => saveCart(cart), [cart])

  return <CartContext value={{ cart, dispatch, locked, setLocked }}>{children}</CartContext>
}
