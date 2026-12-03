/// <reference lib="esnext" />
// The palette's accent as Tailwind classes over the --brand* tokens of src/index.css (pattern color-palettes, UI review
// U30): one name per use, the same in every palette and theme, so no component takes the palette or `dark` for it.
// Gains, losses and the section colours are not here: no palette changes them
export const BRAND = {
  /** a filled primary button (Load) */
  btn: 'bg-[var(--brand-btn)] hover:bg-[var(--brand-btn-hover)] text-white',
  /** the chosen option of a Pill */
  pillOn: 'bg-[var(--brand-btn)] text-white shadow-sm',
  /** the focus border of a text field */
  focusBorder: 'focus:border-[var(--brand-strong)]',
  /** a checkbox */
  check: 'accent-[var(--brand)]',
  /** the ticker text in the search field and the suggestions */
  text: 'text-[var(--brand-strong)]',
  /** a status that is fine (proxy up, a done log line) */
  ok: 'text-[var(--brand-ring)]',
  /** a live dot */
  dot: 'bg-[var(--brand-ring)]',
  /** a command block */
  mono: 'bg-slate-50 text-[var(--brand-strong)] dark:bg-slate-900',
} as const;
