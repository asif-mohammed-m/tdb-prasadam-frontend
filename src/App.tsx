import { useState } from 'react'
import './index.css'

type Product = { id: number; name: string; price: number; releaseDate: string }

const products: Product[] = [
  { id: 1, name: 'Sample Product A', price: 49, releaseDate: '2027-02-01' },
  { id: 2, name: 'Sample Product B', price: 79, releaseDate: '2027-03-15' },
]

export default function App() {
  const [cart, setCart] = useState<Record<number, number>>({})
  const add = (id: number) => setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }))
  const total = products.reduce((s, p) => s + p.price * (cart[p.id] ?? 0), 0)

  return (
    <main className="container">
      <h1>Pre-Order</h1>
      <ul className="products">
        {products.map((p) => (
          <li key={p.id}>
            <h2>{p.name}</h2>
            <p>${p.price} · ships {p.releaseDate}</p>
            <button onClick={() => add(p.id)}>Pre-order ({cart[p.id] ?? 0})</button>
          </li>
        ))}
      </ul>
      <p className="total">Total: ${total}</p>
    </main>
  )
}
