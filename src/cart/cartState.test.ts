import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_QUANTITY, cartReducer, cartTotal, emptyCart, loadCart, saveCart } from './cartState'

const temple = { templeId: 't4', templeName: 'Sabarimala' }
const aravana = { id: 'a', name: 'Aravana Payasam', price: 100 }
const appam = { id: 'b', name: 'Appam', price: 50 }

describe('cartReducer', () => {
  it('totals 2 aravana at 100 and 1 appam at 50 as 250', () => {
    let cart = emptyCart
    cart = cartReducer(cart, { type: 'add', ...temple, item: aravana })
    cart = cartReducer(cart, { type: 'add', ...temple, item: aravana })
    cart = cartReducer(cart, { type: 'add', ...temple, item: appam })
    expect(cartTotal(cart)).toBe(250)
  })

  it('clamps quantity and removes lines, emptying the cart after the last one', () => {
    let cart = cartReducer(emptyCart, { type: 'add', ...temple, item: aravana })
    cart = cartReducer(cart, { type: 'setQuantity', itemId: 'a', quantity: 999 })
    expect(cart.lines[0].quantity).toBe(MAX_QUANTITY)
    cart = cartReducer(cart, { type: 'setQuantity', itemId: 'a', quantity: 0 })
    expect(cart.lines[0].quantity).toBe(1)
    expect(cartReducer(cart, { type: 'remove', itemId: 'a' })).toEqual(emptyCart)
  })

  it('starts a new cart when adding from a different temple', () => {
    let cart = cartReducer(emptyCart, { type: 'add', ...temple, item: aravana })
    cart = cartReducer(cart, { type: 'add', templeId: 't1', templeName: 'Tirupati', item: appam })
    expect(cart.templeId).toBe('t1')
    expect(cart.lines).toHaveLength(1)
  })
})

describe('cart persistence', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips through localStorage', () => {
    const cart = cartReducer(emptyCart, { type: 'add', ...temple, item: aravana })
    saveCart(cart)
    expect(loadCart()).toEqual(cart)
  })

  it('ignores corrupt saved data', () => {
    localStorage.setItem('preorder.cart.v1', '{not json')
    expect(loadCart()).toEqual(emptyCart)
    localStorage.setItem('preorder.cart.v1', JSON.stringify({ templeId: 't1', templeName: 'x', lines: [{ itemId: 1 }] }))
    expect(loadCart()).toEqual(emptyCart)
  })
})
