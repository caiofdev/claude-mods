// Pixel-art critters inspired by Claude's mascot (not the official art), one
// hat per activity. A 14 x 12 grid: `o` body, `e` eye, `h` hat, `k` hat's
// darker part, `p` prop, `.` empty. Desktop draws them as an SVG (SMIL for the
// walk), the terminal as half-block cells in a Raster.

import type { ActivityKind } from '../types'

export const SPRITE_W = 14
export const SPRITE_H = 12

const BODY_COLOR = '#D97757'
const EYE_COLOR = '#2B1B14'

const BODY = [
  '..............', // 0
  '..............', // 1
  '..............', // 2
  '..............', // 3
  '..oooooooooo..', // 4
  '..ooeooooeoo..', // 5
  '..ooeooooeoo..', // 6
  'oooooooooooooo', // 7
  '..oooooooooo..', // 8
  '..oooooooooo..', // 9
]
const LEGS_A = '..o.o....o.o..' // 10
const LEGS_B = '...o.o..o.o...'

type Hat = { rows: Record<number, string>; h?: string; k?: string; p?: string }

const HATS: Record<ActivityKind, Hat> = {
  // Beret and a quill.
  writer: {
    rows: { 1: '.......h......', 2: '...hhhhhhh....', 3: '..hhhhhhhhhh..', 4: '.............p', 5: '............p.', 6: '............p.' },
    h: '#8E6CC9',
    p: '#F2E8D5',
  },
  // Green cap, brim to the side.
  dev: {
    rows: { 1: '....hhhhh.....', 2: '...hhhhhhh....', 3: '..hhhhhhhhkkk.' },
    h: '#3BAA6E',
    k: '#2C7F52',
  },
  // Dark beanie.
  terminal: {
    rows: { 2: '...hhhhhhhh...', 3: '..hkhkhkhkhk..' },
    h: '#3A3F47',
    k: '#555B66',
  },
  // Detective's hat.
  reader: {
    rows: { 1: '.....hhhh.....', 2: '....kkkkkk....', 3: '..hhhhhhhhhh..' },
    h: '#8B5A2B',
    k: '#5C3B1C',
  },
  // Blue cap with an antenna.
  web: {
    rows: { 0: '......p.......', 1: '......k.......', 2: '...hhhhhhhh...', 3: '..hhhhhhhhhh..' },
    h: '#4A90E2',
    k: '#9AA4B2',
    p: '#E0A030',
  },
  // White captain's hat.
  manager: {
    rows: { 0: '....hhhhhh....', 1: '...hhhhhhhh...', 2: '...hhhhhhhh...', 3: '...kkkkkkkk...' },
    h: '#F2F2F2',
    k: '#2F3A4A',
  },
  // Yellow hard hat.
  planner: {
    rows: { 1: '....hhhhhh....', 2: '...hhhhhhhh...', 3: '..kkkkkkkkkk..' },
    h: '#F2C230',
    k: '#C99A12',
  },
  // No hat, thought bubbles.
  thinker: {
    rows: { 0: '.............p', 2: '............p.' },
    p: '#CFD6DE',
  },
  // Grey cap.
  working: {
    rows: { 1: '....hhhhh.....', 2: '...hhhhhhh....', 3: '..hhhhhhhhkkk.' },
    h: '#9AA4B2',
    k: '#6B7280',
  },
  // Party hat.
  done: {
    rows: { 0: '......p.......', 1: '......h.......', 2: '.....hhh......', 3: '....hhhhh.....' },
    h: '#3BAA6E',
    p: '#F2C230',
  },
  failed: {
    rows: { 1: '.............p', 2: '.............p', 4: '.............p' },
    p: '#D9534F',
  },
  // Nightcap.
  idle: {
    rows: { 0: '.........h....', 1: '......hhh.....', 2: '....hhhhhh....', 3: '...hhhhhhhh...' },
    h: '#4A6FA5',
  },
}

/** The grid of colors for one frame; null is an empty pixel. */
export function pixels(kind: ActivityKind, frame: number): (string | null)[][] {
  const hat = HATS[kind]
  const grid: (string | null)[][] = []
  for (let y = 0; y < SPRITE_H; y++) {
    const row: (string | null)[] = []
    const body = y < BODY.length ? BODY[y] : y === 10 ? (frame % 2 === 0 ? LEGS_A : LEGS_B) : undefined
    const over = hat.rows[y]
    for (let x = 0; x < SPRITE_W; x++) {
      const o = over?.[x] ?? '.'
      const b = body?.[x] ?? '.'
      if (o === 'h' && hat.h) row.push(hat.h)
      else if (o === 'k' && hat.k) row.push(hat.k)
      else if (o === 'p' && hat.p) row.push(hat.p)
      else if (b === 'o') row.push(BODY_COLOR)
      else if (b === 'e') row.push(kind === 'failed' ? '#7A1F1F' : EYE_COLOR)
      else row.push(null)
    }
    grid.push(row)
  }
  return grid
}

function rects(grid: (string | null)[][], rowFrom: number, rowTo: number): string {
  let out = ''
  for (let y = rowFrom; y <= rowTo; y++) {
    const row = grid[y] ?? []
    for (let x = 0; x < row.length; x++) {
      const c = row[x]
      if (c) out += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`
    }
  }
  return out
}

/**
 * One SVG: body and hat bob, the legs alternate. `isStill` draws frame 0 with
 * no animation; `opacity` dims a planned agent.
 */
export function spriteSvg(kind: ActivityKind, isStill: boolean, opacity = 1): string {
  const a = pixels(kind, 0)
  const b = pixels(kind, 1)
  const top = rects(a, 0, 9)
  const legsA = rects(a, 10, 11)
  const legsB = rects(b, 10, 11)
  const anim = !isStill
  const bob = anim
    ? '<animateTransform attributeName="transform" type="translate" values="0 0;0 -0.5;0 0" dur="0.9s" repeatCount="indefinite"/>'
    : ''
  const swapA = anim
    ? '<animate attributeName="opacity" values="1;0" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>'
    : ''
  const swapB = anim
    ? '<animate attributeName="opacity" values="0;1" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>'
    : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -1 ${SPRITE_W} ${SPRITE_H + 1}" ` +
    `shape-rendering="crispEdges" opacity="${opacity}">` +
    `<g>${bob}${top}</g>` +
    `<g>${swapA}${legsA}</g>` +
    (anim ? `<g opacity="0">${swapB}${legsB}</g>` : '') +
    `</svg>`
  )
}

const DEFAULT = 0x01000000
const UPPER = 0x2580
const LOWER = 0x2584
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function hex(c: string | null): number {
  return c ? parseInt(c.slice(1), 16) : DEFAULT
}

function base64(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0
    const b = bytes[i + 1] ?? 0
    const c = bytes[i + 2] ?? 0
    const n = (a << 16) | (b << 8) | c
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63]! : '='
    out += i + 2 < bytes.length ? B64[n & 63]! : '='
  }
  return out
}

/** Raster cells for the terminal: two pixel rows per cell row, half blocks. */
export function spriteCells(kind: ActivityKind, frame: number, dim = false): { columns: number; rows: number; cells: string } {
  const grid = pixels(kind, frame)
  const rows = SPRITE_H / 2
  const words = new Uint32Array(SPRITE_W * rows * 3)
  let i = 0
  const shade = (c: string | null) => (c && dim ? '#6B6B6B' : c)
  for (let r = 0; r < rows; r++) {
    for (let x = 0; x < SPRITE_W; x++) {
      const top = shade(grid[r * 2]?.[x] ?? null)
      const low = shade(grid[r * 2 + 1]?.[x] ?? null)
      if (top && low) words.set([UPPER, hex(top), hex(low)], i)
      else if (top) words.set([UPPER, hex(top), DEFAULT], i)
      else if (low) words.set([LOWER, hex(low), DEFAULT], i)
      else words.set([0x20, DEFAULT, DEFAULT], i)
      i += 3
    }
  }
  return { columns: SPRITE_W, rows, cells: base64(new Uint8Array(words.buffer)) }
}
