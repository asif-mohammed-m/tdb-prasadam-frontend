# Prasadam Pre-Order

A web app for pre-ordering temple prasadam. Devotees pick a temple, add items to a cart and place an order for collection at a counter. Counter staff look up and cancel orders when devotees arrive.

There is no backend yet: all data comes from an in-memory **mock API** that behaves like a real network (random 200–1000 ms delays and random failures).

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS v4 · React Router · Vitest + Testing Library · axe-core

## Getting started

Requires **Node 20 or newer** (Vite does not run on older versions).

```bash
nvm use 24        # if you use nvm
npm install
npm run dev       # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run all tests once |
| `npm run lint` | Lint the code |

## Screens

| URL | Who | What |
|---|---|---|
| `/#/` | Devotee | Choose a temple, search its items, manage the cart, fill the order form, see the confirmation |
| `/#/orders` | Counter staff | List orders, filter by collection date and status, search by phone, page through results, cancel an order |

Filters and the page number of the staff screen live in the URL (e.g. `#/orders?status=COLLECTED&page=2`), so a refresh keeps them. The cart is saved in `localStorage`.

## Mock API (`src/api`)

All calls return promises, take a random 200–1000 ms, and fail 10% of the time with a retryable `ApiError`.

| Call | Purpose |
|---|---|
| `getTemples()` | List temples |
| `getItems(templeId)` | A temple's prasadam items (name, price, active flag) |
| `getCounters(templeId)` | A temple's collection counters |
| `createOrder(request)` | Place an order (supports an `idempotencyKey` so retries never duplicate it) |
| `getOrders(query)` | List orders with filters (`status`, `phone`, `pickupFrom`/`pickupTo`, …) and pages |
| `cancelOrder(orderId)` | Cancel a placed order |

Seed data: 4 temples with 9–10 items each, 2–3 counters each, and 54 existing orders (the same on every reload).

Tune it in code with `setApiConfig({ failureRate, minDelayMs, maxDelayMs })` and reset the data with `resetMockDb()`. The defaults are at the top of `src/api/mockApi.ts`. Set `failureRate: 1` to see every error state.

## Project structure

```
src/
  api/          mock API, seed data and types
  cart/         cart state (reducer), persistence, context
  components/   items list, cart, order form, confirmation, cancel dialog …
  pages/        ShopPage (devotee) and OrdersPage (staff)
  hooks/        useAsync (loading / error / retry)
  lib/          validation, formatting, dates, shared UI classes
  test/         test setup and the axe-core helper
```

## Testing

`npm test` runs unit and UI tests that drive the real UI against the real mock API. They include a keyboard-only walkthrough of the whole ordering flow and an axe-core accessibility check of every screen. Colour contrast and horizontal overflow can't be measured in the test DOM, so those are checked in a real browser at 360 px wide.

## Accessibility and mobile

Built for phones first (works at 360 px with no horizontal scrolling) and to WCAG 2.2 AA: every field is labelled, errors are announced, everything works with a keyboard, and colours meet contrast requirements.

## Contributing

Work happens on feature branches and is merged into `main` through pull requests. Do not commit directly to `main`.
