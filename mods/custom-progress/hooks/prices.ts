// Estimated USD per 1M tokens (Anthropic first-party list prices, Nov 2026).
// Cache writes are all priced at the 1-hour rate (2x input), deliberately
// conservative: the figure shown is an ESTIMATE, never a bill.
export type Price = { input: number; output: number; cacheRead: number }

export const PRICES: Record<string, Price> = {
  'fable-5-2': { input: 8, output: 40, cacheRead: 0.2 },
  'mythos-5-2': { input: 8, output: 40, cacheRead: 0.2 },
  'fable-5-1': { input: 10, output: 50, cacheRead: 1 },
  'mythos-5-1': { input: 10, output: 50, cacheRead: 1 },
  'fable-5': { input: 10, output: 50, cacheRead: 1 },
  'mythos-5': { input: 10, output: 50, cacheRead: 1 },
  'opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'opus-5': { input: 5, output: 25, cacheRead: 0.5 },
  'opus-4-8': { input: 5, output: 25, cacheRead: 0.5 },
  'opus-4-7': { input: 5, output: 25, cacheRead: 0.5 },
  'opus-4-6': { input: 5, output: 25, cacheRead: 0.5 },
  'sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'sonnet-5': { input: 2, output: 10, cacheRead: 0.2 },
  'sonnet-4-6': { input: 3, output: 15, cacheRead: 0.3 },
  'haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
  'haiku-4-5': { input: 1, output: 5, cacheRead: 0.1 },
}

const FAMILY_DEFAULT: Record<string, string> = {
  fable: 'fable-5-2',
  mythos: 'mythos-5-2',
  opus: 'opus-5-5',
  sonnet: 'sonnet-5-5',
  haiku: 'haiku-5-5',
}

const CACHE_WRITE_1H = 2

/** `claude-opus-5-5[1m]`, `anthropic.claude-sonnet-5-5`, `opus` -> a PRICES key. */
export function priceKey(model: string): string | null {
  const m = model.toLowerCase().match(/(fable|mythos|opus|sonnet|haiku)(?:-(\d+))?(?:-(\d+))?/)
  if (!m || !m[1]) return null
  const family = m[1]
  const major = m[2]
  const minor = m[3]
  if (major) {
    const exact = minor && minor.length <= 2 ? `${family}-${major}-${minor}` : `${family}-${major}`
    if (PRICES[exact]) return exact
    if (PRICES[`${family}-${major}`]) return `${family}-${major}`
  }
  return FAMILY_DEFAULT[family] ?? null
}

export type UsageLike = {
  model: string
  input_tokens?: number
  output_tokens?: number
  cache_read_input_tokens?: number | null
  cache_creation_input_tokens?: number | null
}

/** Sum of every usage entry at its own model's price; null when no entry is priced. */
export function estimateUsd(usage: readonly UsageLike[] | undefined): number | null {
  if (!usage || usage.length === 0) return null
  let total = 0
  let priced = false
  for (const u of usage) {
    const key = priceKey(u.model)
    if (!key) continue
    const p = PRICES[key]
    if (!p) continue
    priced = true
    total +=
      ((u.input_tokens ?? 0) * p.input +
        (u.output_tokens ?? 0) * p.output +
        (u.cache_read_input_tokens ?? 0) * p.cacheRead +
        (u.cache_creation_input_tokens ?? 0) * p.input * CACHE_WRITE_1H) /
      1_000_000
  }
  return priced ? total : null
}

/** `claude-sonnet-5-5` -> `Sonnet 5.5`; unknown ids pass through shortened. */
export function shortModel(model: string | undefined): string {
  if (!model) return '—'
  const m = model.toLowerCase().match(/(fable|mythos|opus|sonnet|haiku)(?:-(\d+))?(?:-(\d{1,2})(?!\d))?/)
  if (!m || !m[1]) return model.length > 14 ? model.slice(0, 13) + '…' : model
  const family = m[1]
  const major = m[2]
  const minor = m[3]
  const name = family.charAt(0).toUpperCase() + family.slice(1)
  return major ? `${name} ${major}${minor ? '.' + minor : ''}` : name
}

export function tierOf(model: string | undefined): string {
  const m = (model ?? '').toLowerCase().match(/fable|mythos|opus|sonnet|haiku/)
  return m ? m[0] : 'other'
}

export function formatUsd(usd: number | null): string {
  if (usd === null) return '—'
  if (usd < 0.01) return `$${usd.toFixed(4)}`
  if (usd < 10) return `$${usd.toFixed(3)}`
  return `$${usd.toFixed(2)}`
}
