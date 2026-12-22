import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// Routes live in the URL hash, so every test starts on the home route.
beforeEach(() => {
  window.location.hash = ''
})
afterEach(() => cleanup())
