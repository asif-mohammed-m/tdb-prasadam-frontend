import axe from 'axe-core'
import { expect } from 'vitest'

/**
 * Runs axe-core over the whole document and fails with a readable list of violations.
 * Colour contrast is switched off because jsdom has no layout or styles; contrast is
 * checked separately in a real browser (see the PR description).
 */
export async function expectNoA11yViolations() {
  const results = await axe.run(document, { rules: { 'color-contrast': { enabled: false } } })
  const summary = results.violations.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary).toEqual([])
}
