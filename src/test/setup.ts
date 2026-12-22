import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// Routes live in the URL hash, so every test starts on the home route.
beforeEach(() => {
  document.documentElement.lang = 'en' // index.html sets this in the real app
  window.location.hash = ''
})
afterEach(() => cleanup())
