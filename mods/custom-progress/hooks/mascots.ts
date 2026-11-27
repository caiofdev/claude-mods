// A small block-art critter inspired by Claude's mascot (not the official
// art), dressed for what its agent is doing. Three rows, 11 cells wide.
// Frame 0 is the still image drawn under reduced motion.

import type { ActivityKind } from '../types'

type Outfit = {
  /** The head's top row, 8 cells: a hat, or the bare head. */
  top: readonly string[]
  /** The face row's eyes, 3 cells between the cheeks. */
  eyes: readonly string[]
  /** Up to 3 cells right of each row, per frame. */
  propTop: readonly string[]
  propMid: readonly string[]
  propLow: readonly string[]
  /** Eyes may blink now and then. */
  canBlink: boolean
  /** One glyph (or two) for a single-line seat. */
  glyph: string
}

const HEAD = ' ▄█████▄'
const LEGS = ['  ▘▝  ▘▝', '  ▝▘  ▝▘']

const OUTFITS: Record<ActivityKind, Outfit> = {
  // Beret and round glasses, a quill that moves across the page.
  writer: {
    top: ['▄▄█████▄'],
    eyes: ['○-○'],
    propTop: [''],
    propMid: ['✎', ' ✎'],
    propLow: ['▤', '▤'],
    canBlink: false,
    glyph: '✎',
  },
  // Shades on, code tag blinking.
  dev: {
    top: [HEAD],
    eyes: ['■-■'],
    propTop: [''],
    propMid: ['</>', '< >'],
    propLow: [''],
    canBlink: false,
    glyph: '</>',
  },
  terminal: {
    top: [HEAD],
    eyes: ['• •'],
    propTop: [''],
    propMid: ['>_', '> '],
    propLow: [''],
    canBlink: true,
    glyph: '>_',
  },
  // Deerstalker and a magnifier sweeping side to side.
  reader: {
    top: [' ▄▟███▙▄'],
    eyes: ['• •', '  •', '• •', '•  '],
    propTop: [''],
    propMid: ['⌕', ' ⌕'],
    propLow: [''],
    canBlink: false,
    glyph: '⌕',
  },
  // Antenna up, globe spinning.
  web: {
    top: [' ▄██┴██▄'],
    eyes: ['• •'],
    propTop: ['·', '∙'],
    propMid: ['◎', '◉'],
    propLow: [''],
    canBlink: true,
    glyph: '◎',
  },
  manager: {
    top: [HEAD],
    eyes: ['• •'],
    propTop: [''],
    propMid: ['⇉', '⇶'],
    propLow: [''],
    canBlink: true,
    glyph: '⇉',
  },
  planner: {
    top: [HEAD],
    eyes: ['• •'],
    propTop: [''],
    propMid: ['☐', '☑'],
    propLow: [''],
    canBlink: true,
    glyph: '☑',
  },
  // Thought bubbles rising.
  thinker: {
    top: [HEAD],
    eyes: ['- -'],
    propTop: ['∘', '○', '◯'],
    propMid: ['', '∘', '∘'],
    propLow: [''],
    canBlink: false,
    glyph: '…',
  },
  working: {
    top: [HEAD],
    eyes: ['• •'],
    propTop: [''],
    propMid: ['✱', '✲'],
    propLow: [''],
    canBlink: true,
    glyph: '✱',
  },
  done: {
    top: [HEAD],
    eyes: ['^ ^'],
    propTop: [''],
    propMid: ['✓'],
    propLow: [''],
    canBlink: false,
    glyph: '✓',
  },
  failed: {
    top: [HEAD],
    eyes: ['x x'],
    propTop: [''],
    propMid: ['!'],
    propLow: [''],
    canBlink: false,
    glyph: '✗',
  },
  idle: {
    top: [HEAD],
    eyes: ['- -'],
    propTop: ['z', 'zZ'],
    propMid: [''],
    propLow: [''],
    canBlink: false,
    glyph: 'z',
  },
}

/** Every outfit, in the order the gallery shows them. */
export const ALL_KINDS: readonly ActivityKind[] = [
  'writer',
  'dev',
  'terminal',
  'reader',
  'web',
  'manager',
  'planner',
  'thinker',
  'working',
  'done',
  'failed',
  'idle',
]

function pick(list: readonly string[], frame: number): string {
  return list[frame % list.length] ?? ''
}

/** Three rows of the dressed critter, each 11 cells. */
export function critter(kind: ActivityKind, frame: number, isStill: boolean): [string, string, string] {
  const o = OUTFITS[kind]
  const f = isStill ? 0 : frame
  const isBlink = !isStill && o.canBlink && frame % 7 === 6
  const eyes = isBlink ? '- -' : pick(o.eyes, f)
  const legs = kind === 'done' || kind === 'failed' || kind === 'idle' || isStill ? LEGS[0] : pick(LEGS, f)
  return [
    (pick(o.top, f) + pick(o.propTop, f).padStart(2)).padEnd(11),
    (` █ ${eyes} █` + ' ' + pick(o.propMid, f)).padEnd(11),
    ((legs ?? '') + ' ' + pick(o.propLow, f)).padEnd(11),
  ]
}

export function glyph(kind: ActivityKind): string {
  return OUTFITS[kind].glyph
}

export function bar(fraction: number, width: number): string {
  const f = Math.max(0, Math.min(1, fraction))
  const full = Math.round(f * width)
  return '█'.repeat(full) + '░'.repeat(Math.max(0, width - full))
}

export function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}
