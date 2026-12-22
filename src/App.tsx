import { useState } from 'react'
import { ItemsList } from './components/ItemsList'
import { TemplePicker } from './components/TemplePicker'

export default function App() {
  const [templeId, setTempleId] = useState('')

  return (
    <div className="min-h-screen bg-orange-50/50">
      <main className="mx-auto max-w-xl space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold text-stone-900">Prasadam Pre-Order</h1>
        <TemplePicker value={templeId} onChange={setTempleId} />
        {templeId ? (
          <ItemsList key={templeId} templeId={templeId} />
        ) : (
          <p className="text-stone-600">Choose a temple to see its prasadam items.</p>
        )}
      </main>
    </div>
  )
}
