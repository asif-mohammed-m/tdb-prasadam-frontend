/**
 * Shared class names. Colour choices are picked for WCAG AA:
 * - text is stone-600 or darker on white / orange-50 (>= 4.5:1)
 * - control borders are stone-500 (>= 3:1 against white)
 * - white text only on orange-700 / red-700 / green-700 / amber-800 or darker (>= 4.5:1)
 * Text inputs are 16px so iOS Safari doesn't zoom in on focus, and controls are >= 44px tall.
 */
export const control =
  'w-full min-h-11 rounded-xl border border-stone-500 bg-white px-3 py-2 text-base text-stone-900 placeholder:text-stone-500 shadow-sm motion-safe:transition focus-visible:border-orange-700 disabled:bg-stone-100 disabled:text-stone-600'

export const controlInvalid = 'border-2 border-red-700'

export const buttonPrimary =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-orange-700 px-4 py-2 text-base font-semibold text-white shadow-sm motion-safe:transition hover:bg-orange-800 hover:shadow-md active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60'

export const buttonSecondary =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-500 bg-white px-4 py-2 text-base font-medium text-stone-900 shadow-sm motion-safe:transition hover:bg-stone-100 disabled:opacity-50'

export const linkButton = 'inline-flex min-h-11 items-center text-base font-medium text-orange-800 underline hover:text-orange-950'

/** White surface used for every panel. */
export const card = 'rounded-2xl border border-orange-100 bg-white shadow-sm'

/** Soft tints for the round item initials (decorative, dark text on a light tint). */
const tints = [
  'bg-orange-100 text-orange-900',
  'bg-amber-100 text-amber-900',
  'bg-rose-100 text-rose-900',
  'bg-emerald-100 text-emerald-900',
  'bg-sky-100 text-sky-900',
]
export const tintFor = (name: string) => tints[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % tints.length]
