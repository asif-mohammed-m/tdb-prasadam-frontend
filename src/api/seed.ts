import type { Counter, Order, OrderLine, OrderStatus, PrasadamItem, Temple } from './types.ts'

/** Small deterministic PRNG so seed data is identical on every reload. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const temples: Temple[] = [
  { id: 't1', name: 'Sri Venkateswara Temple', city: 'Tirupati' },
  { id: 't2', name: 'Meenakshi Amman Temple', city: 'Madurai' },
  { id: 't3', name: 'Siddhivinayak Temple', city: 'Mumbai' },
  { id: 't4', name: 'Sabarimala Sri Dharmasastha Temple', city: 'Sabarimala' },
]

const itemSeed: Record<string, [string, number, boolean][]> = {
  t1: [
    ['Tirupati Laddu', 50, true],
    ['Large Laddu', 200, true],
    ['Vada', 100, true],
    ['Pulihora', 30, true],
    ['Sweet Pongal', 30, true],
    ['Dadhojanam', 30, true],
    ['Chakkara Pongal', 35, true],
    ['Murukku', 40, true],
    ['Appam', 45, true],
    ['Seasonal Special Box', 150, false],
  ],
  t2: [
    ['Sakkarai Pongal', 30, true],
    ['Puliyodharai', 25, true],
    ['Venn Pongal', 25, true],
    ['Kesari', 20, true],
    ['Curd Rice', 20, true],
    ['Adhirasam', 40, true],
    ['Thenkuzhal', 35, true],
    ['Laddu', 15, true],
    ['Panchamritham', 60, false],
  ],
  t3: [
    ['Modak', 30, true],
    ['Boondi Laddu', 20, true],
    ['Motichoor Laddu', 25, true],
    ['Coconut Barfi', 40, true],
    ['Peda', 35, true],
    ['Sheera', 20, true],
    ['Sabudana Khichdi', 40, true],
    ['Puran Poli', 45, true],
    ['Festival Hamper', 250, false],
  ],
  t4: [
    ['Aravana Payasam', 100, true],
    ['Unniyappam', 50, true],
    ['Appam', 40, true],
    ['Ney Payasam', 60, true],
    ['Vibhuti Packet', 10, true],
    ['Panchamritham', 45, true],
    ['Ghee Abhishekam Coupon', 120, true],
    ['Pushpanjali Prasadam', 30, true],
    ['Mandala Season Hamper', 300, false],
  ],
}

const counterSeed: Record<string, [string, string][]> = {
  t1: [
    ['Counter A', 'Main Gate'],
    ['Counter B', 'Queue Complex 1'],
    ['Counter C', 'Mada Street'],
  ],
  t2: [
    ['East Tower Counter', 'East Gopuram'],
    ['West Tower Counter', 'West Gopuram'],
  ],
  t3: [
    ['Prabhadevi Counter', 'Main Entrance'],
    ['Annex Counter', 'Parking Annex'],
  ],
  t4: [
    ['Sannidhanam Counter', 'Near Pathinettam Padi'],
    ['Malikappuram Counter', 'Malikappuram Temple'],
  ],
}

const firstNames = ['Aarav', 'Priya', 'Ravi', 'Lakshmi', 'Karthik', 'Divya', 'Suresh', 'Anitha', 'Mohan', 'Kavya', 'Arjun', 'Meera', 'Vijay', 'Sneha', 'Rahul']
const lastNames = ['Kumar', 'Reddy', 'Iyer', 'Nair', 'Sharma', 'Patel', 'Naidu', 'Menon', 'Rao', 'Singh']

const DAY = 24 * 60 * 60 * 1000
const isoDate = (d: Date) => d.toISOString().slice(0, 10)

export function buildSeed() {
  const rand = mulberry32(2026)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))

  const items: PrasadamItem[] = []
  const counters: Counter[] = []
  for (const t of temples) {
    itemSeed[t.id].forEach(([name, price, active], i) =>
      items.push({ id: `${t.id}-i${i + 1}`, templeId: t.id, name, price, active }),
    )
    counterSeed[t.id].forEach(([name, location], i) =>
      counters.push({ id: `${t.id}-c${i + 1}`, templeId: t.id, name, location }),
    )
  }

  const now = Date.now()
  const today = isoDate(new Date(now))
  const orders: Order[] = []
  const ORDER_COUNT = 54

  for (let n = 1; n <= ORDER_COUNT; n++) {
    const temple = pick(temples)
    const templeItems = items.filter((i) => i.templeId === temple.id && i.active)
    const templeCounters = counters.filter((c) => c.templeId === temple.id)

    const lineCount = int(1, 4)
    const chosen = new Set<PrasadamItem>()
    while (chosen.size < lineCount) chosen.add(pick(templeItems))
    const lines: OrderLine[] = [...chosen].map((i) => ({
      itemId: i.id,
      name: i.name,
      unitPrice: i.price,
      quantity: int(1, 6),
    }))

    const createdMs = now - int(1, 12 * 24) * 60 * 60 * 1000 // up to 12 days ago
    const pickupMs = createdMs + int(1, 9) * DAY
    const pickupDate = isoDate(new Date(pickupMs))

    let status: OrderStatus
    const roll = rand()
    if (roll < 0.12) status = 'CANCELLED'
    else status = pickupDate < today ? 'COLLECTED' : 'PLACED'

    const order: Order = {
      id: `ORD-${String(1000 + n)}`,
      templeId: temple.id,
      counterId: pick(templeCounters).id,
      customerName: `${pick(firstNames)} ${pick(lastNames)}`,
      phone: `9${int(100000000, 999999999)}`,
      pickupDate,
      lines,
      total: lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      status,
      createdAt: new Date(createdMs).toISOString(),
    }
    if (status === 'CANCELLED') {
      order.cancelledAt = new Date(createdMs + int(5, 600) * 60 * 1000).toISOString()
    }
    orders.push(order)
  }

  return { temples, items, counters, orders }
}
