// The band's track, in Claude's orange: a dark rail with a notch at each task
// boundary, a gradient fill up to the progress, sparks that fly off the fill's
// edge and fade, and "Tasks 1/4" written in the rail.

export const ACCENT = '#D97757'
const RAIL = '#262322'
const NOTCH = '#4A403C'
const FILL_FROM = '#A9502F'
const FILL_TO = '#E8916F'
const SPARKS = ['#F2B79B', '#E8916F', '#D97757', '#FFD7C2']

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** A small deterministic generator, so the sparks stay put between redraws. */
function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x1_0000_0000
  }
}

export type TrackInput = {
  width: number
  done: number
  total: number
  label: string
  isStill: boolean
  /** Changes the scatter; the flow's title is a good one. */
  seed: string
}

export function trackSvg(input: TrackInput): string {
  const h = 22
  const w = Math.max(80, Math.round(input.width))
  const frac = input.total > 0 ? Math.max(0, Math.min(1, input.done / input.total)) : 0
  // A sliver even at 0, so the rail never reads as empty and broken.
  const fillW = Math.max(h, Math.round(frac * w))
  const textW = Math.round(input.label.length * 7)

  let notches = ''
  for (let k = 1; k < input.total; k++) {
    const x = Math.round((k / input.total) * w)
    notches += `<rect x="${x - 1}" y="${h - 6}" width="2" height="4" rx="1" fill="${x < fillW ? '#00000033' : NOTCH}"/>`
  }

  // Sparks leave the fill's edge to the right, rise or fall a little, and fade.
  const rand = seeded([...input.seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7))
  let sparks = ''
  const edge = fillW - 4
  const isMoving = !input.isStill && frac < 1
  for (let i = 0; i < 14; i++) {
    const y = Math.round(4 + rand() * (h - 8))
    const size = rand() < 0.35 ? 3 : 2
    const color = SPARKS[Math.floor(rand() * SPARKS.length)] ?? ACCENT
    const dx = Math.round(14 + rand() * 46)
    const dy = Math.round((rand() - 0.5) * 8)
    const dur = (0.9 + rand() * 1.1).toFixed(2)
    const begin = (rand() * 1.8).toFixed(2)
    if (isMoving) {
      sparks +=
        `<rect x="${edge}" y="${y}" width="${size}" height="${size}" fill="${color}" opacity="0">` +
        `<animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
        `<animate attributeName="opacity" values="0;1;0" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
        `</rect>`
    } else if (frac < 1 && i < 6) {
      sparks += `<rect x="${edge + Math.round(dx / 2)}" y="${y}" width="${size}" height="${size}" fill="${color}" opacity="0.5"/>`
    }
  }

  const shimmer = isMoving
    ? `<rect x="-60" y="0" width="60" height="${h}" fill="url(#shine)">` +
      `<animate attributeName="x" values="-60;${fillW}" dur="2.2s" repeatCount="indefinite"/></rect>`
    : ''

  // The label sits on the fill when it fits there, else just past it.
  const isOnFill = fillW >= textW + 20
  const textX = isOnFill ? fillW - 10 : Math.min(w - 8, fillW + 10)
  const anchor = isOnFill ? 'end' : 'start'
  const textColor = isOnFill ? '#2A140B' : '#E8C9BB'

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs>` +
    `<linearGradient id="fill" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${FILL_FROM}"/><stop offset="1" stop-color="${FILL_TO}"/></linearGradient>` +
    `<linearGradient id="shine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<clipPath id="fillclip"><rect x="0" y="0" width="${fillW}" height="${h}" rx="${h / 2}"/></clipPath>` +
    `</defs>` +
    `<rect x="0" y="0" width="${w}" height="${h}" rx="${h / 2}" fill="${RAIL}"/>` +
    notches +
    `<g clip-path="url(#fillclip)"><rect x="0" y="0" width="${fillW}" height="${h}" fill="url(#fill)"/>${shimmer}</g>` +
    sparks +
    `<text x="${textX}" y="${h / 2 + 4.5}" text-anchor="${anchor}" ` +
    `font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12.5" font-weight="600" fill="${textColor}">` +
    `${esc(input.label)}</text>` +
    `</svg>`
  )
}

/** The terminal's text track: filled, empty, and a notch at each boundary. */
export function trackText(done: number, total: number, width: number): string {
  const w = Math.max(6, width)
  const frac = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0
  const full = Math.round(frac * w)
  const cells: string[] = []
  for (let i = 0; i < w; i++) cells.push(i < full ? '█' : '░')
  for (let k = 1; k < total; k++) {
    const i = Math.round((k / total) * w)
    if (i >= full && i < w) cells[i] = '│'
  }
  return `▕${cells.join('')}▏`
}
