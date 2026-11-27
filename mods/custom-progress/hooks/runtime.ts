import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface } from 'claude-code'

import type { Activity, ActivityKind, AgentView, FlowState, PlannedAgent, Snapshot } from '../types'
import { langFrom, strings } from './i18n'
import type { Lang, Strings } from './i18n'
import { estimateUsd } from './prices'

export const PLUGIN = 'custom-progress'
export const PANE = 'agents'
export const PROGRESS_TOOL = 'mcp__custom-progress__progress'
export const STEP_TOOL = 'mcp__custom-progress__step'
export const TICK_MS = 500
const PANE_COLUMNS = 64

// Change a tag when that value's fields change: it declines what an earlier
// version stored, which outlives a reload.
export const flowAtom = atom({ plugin: 'custom-progress', key: 'flow' } as const, null, { shape: 'flow-1' })
export const stepsAtom = atom({ plugin: 'custom-progress', key: 'steps' } as const, {}, { shape: 'steps-1' })
export const snapAtom = atom(
  { plugin: 'custom-progress', key: 'snapshot' } as const,
  { agents: [], frame: 0, now: 0 },
  { shape: 'snapshot-3' },
)
export const autoOpenedAtom = atom({ plugin: 'custom-progress', key: 'autoOpened' } as const, false)
export const closedAtom = atom({ plugin: 'custom-progress', key: 'closedByPerson' } as const, false)
export const galleryAtom = atom({ plugin: 'custom-progress', key: 'isGallery' } as const, false)

export const STEP_REMINDER = [
  '',
  '',
  '---',
  `[${PLUGIN}] Report your progress to the user with the tool ${STEP_TOOL}`,
  '({ done, total, note }): once when you start (done: 0, with your planned step count),',
  'after each meaningful step, and right before you finish. Keep `note` under 60 characters.',
].join('\n')

type $ = EngineInterface
export type Opts = { language: string; autoOpen: string; animations: string }
export type Who = { name: string; type: string; description: string }

/** Module-level runtime state: starts over at every reload, as register does. */
export const ctx: {
  opts: Opts
  lang: Lang
  t: Strings
  isStill: boolean
  isBusy: boolean
  lastAnyRunning: boolean
  mainWorking: boolean
  ticks: number
  /** Where the panel was last drawn, for /agents-info to report. */
  lastPane: { placement: string; columns: number; surface: string } | null
} = {
  opts: { language: 'auto', autoOpen: 'filtered', animations: 'auto' },
  lang: 'en',
  t: strings('en'),
  isStill: false,
  isBusy: false,
  lastAnyRunning: false,
  mainWorking: false,
  ticks: 0,
  lastPane: null,
}

const FINISHED = new Set(['completed', 'failed', 'killed'])

/** After this long with no tool call, a running loop is drawn thinking. */
export const THINKING_AFTER_MS = 8_000

const DOC_FILE = /(\.(md|mdx|markdown|txt|rst|adoc|asciidoc|tex|org|rtf)$)|(^|[\\/])(readme|changelog|license|contributing|notes?)([.\\/]|$)/i

/** Which outfit a tool call puts on; null leaves the current one. */
export function classify(tool: string, input: Record<string, unknown>): ActivityKind | null {
  if (tool.startsWith('mcp__custom-progress__')) return null
  const path = String(input.file_path ?? input.notebook_path ?? input.path ?? '')
  switch (tool) {
    case 'Write':
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      return DOC_FILE.test(path) ? 'writer' : 'dev'
    case 'Bash':
    case 'PowerShell':
    case 'BashOutput':
    case 'KillShell':
    case 'Monitor':
      return 'terminal'
    case 'Read':
    case 'Grep':
    case 'Glob':
    case 'LS':
    case 'LSP':
      return 'reader'
    case 'WebFetch':
    case 'WebSearch':
      return 'web'
    case 'Agent':
    case 'Task':
    case 'SendMessage':
      return 'manager'
    case 'TodoWrite':
    case 'TaskCreate':
    case 'TaskUpdate':
    case 'EnterPlanMode':
    case 'ExitPlanMode':
      return 'planner'
  }
  if (/browser|chrome/i.test(tool)) return 'web'
  if (/update_plan|todo/i.test(tool)) return 'planner'
  if (/start_session|send_message/i.test(tool)) return 'manager'
  return 'working'
}

/** The outfit to draw now for one loop. */
export function kindNow(
  act: Activity | undefined,
  state: { bucket?: 'running' | 'finished'; isFailed?: boolean; status?: string },
  now: number,
): ActivityKind {
  if (state.bucket === 'finished') return state.isFailed ? 'failed' : 'done'
  if (state.status === 'idle') return 'idle'
  if (!act || now - act.at > THINKING_AFTER_MS) return 'thinker'
  return act.kind
}

export function num(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : fallback
}

export function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

export function plannedFrom(v: unknown): PlannedAgent[] {
  if (!Array.isArray(v)) return []
  return v
    .map((one): PlannedAgent | null => {
      if (typeof one === 'string') return one.trim() ? { role: one.trim().slice(0, 60) } : null
      if (one && typeof one === 'object') {
        const o = one as Record<string, unknown>
        const role = str(o.role ?? o.name ?? o.type, 60)
        if (!role) return null
        const title = str(o.title, 80)
        const model = str(o.model, 40)
        const effort = str(o.effort, 12)
        const note = str(o.note ?? o.task, 80)
        const after = Array.isArray(o.after) ? o.after.map(n => num(n)).filter(n => n > 0).slice(0, 20) : []
        return {
          role,
          ...(title ? { title } : {}),
          ...(model ? { model } : {}),
          ...(effort ? { effort } : {}),
          ...(note ? { note } : {}),
          ...(after.length ? { after } : {}),
        }
      }
      return null
    })
    .filter((x): x is PlannedAgent => x !== null)
    .slice(0, 50)
}

export function matches(planned: PlannedAgent, who: Who): boolean {
  const keys = [planned.role, planned.title ?? ''].map(k => k.toLowerCase()).filter(Boolean)
  return [who.name, who.type, who.description].some(s => {
    const v = s.toLowerCase()
    return v !== '' && keys.some(k => v === k || v.includes(k) || k.includes(v))
  })
}

/** Planned agents that no started agent has claimed yet (each start claims one). */
export function remainingPlanned(flow: FlowState | null, agents: readonly AgentView[]): PlannedAgent[] {
  if (!flow) return []
  const left = [...flow.plannedAgents]
  for (const a of agents) {
    const i = left.findIndex(p => matches(p, a))
    if (i >= 0) left.splice(i, 1)
  }
  return left
}

export function viewOf(a: AgentInfo, prev: AgentView | undefined, now: number): AgentView {
  const isFinished = FINISHED.has(a.status) || FINISHED.has(a.taskStatus)
  const engineCost = a.cost?.usd
  const ours = estimateUsd(a.usage)
  const effort = a.effort ?? a.lastRequest?.effort
  return {
    id: a.id,
    name: a.name ?? a.description ?? a.type,
    description: a.description ?? '',
    type: a.type,
    status: a.status,
    bucket: isFinished ? 'finished' : 'running',
    isFailed: a.status === 'failed' || a.status === 'killed' || a.taskStatus === 'failed',
    model: a.model ?? a.lastRequest?.model ?? '',
    effort: effort === undefined ? '' : String(effort),
    startedAt: a.startTime,
    endedAt: isFinished ? (prev?.endedAt ?? now) : null,
    contextFill: a.contextWindowSize ? a.tokenCount / a.contextWindowSize : null,
    contextTokens: a.tokenCount,
    totalTokens:
      (a.usage ?? []).reduce(
        (n, u) =>
          n +
          (u.input_tokens ?? 0) +
          (u.output_tokens ?? 0) +
          (u.cache_read_input_tokens ?? 0) +
          (u.cache_creation_input_tokens ?? 0),
        0,
      ) || a.tokenCount,
    costUsd: ours ?? (typeof engineCost === 'number' ? engineCost : null),
    costIsEngine: ours === null && typeof engineCost === 'number',
  }
}

export async function resolveLanguage($: $) {
  if (ctx.opts.language !== 'auto') return
  const fromSettings = await $.settings.read({ key: 'language' }).catch(() => undefined)
  const candidates = [
    typeof fromSettings === 'string' ? fromSettings : undefined,
    await $.env.get('LC_ALL'),
    await $.env.get('LC_MESSAGES'),
    await $.env.get('LANG'),
    await $.env.get('LANGUAGE'),
  ]
  const found = candidates.map(langFrom).find((l): l is Lang => l !== null)
  ctx.lang = found ?? 'en'
  ctx.t = strings(ctx.lang)
  // Windows sets no LANG: ask the system's culture, without holding up the start.
  if (!found) void cultureLanguage($).catch(() => undefined)
}

async function cultureLanguage($: $) {
  const ran = await $.process.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', '(Get-Culture).Name'])
  const lang = ran.exitCode === 0 ? langFrom(ran.stdout) : null
  if (lang && lang !== ctx.lang) {
    ctx.lang = lang
    ctx.t = strings(lang)
    $.ui.invalidate('ui.render')
  }
}

export async function resolveMotion($: $) {
  if (ctx.opts.animations !== 'auto') {
    ctx.isStill = ctx.opts.animations === 'off'
    return
  }
  const reduced = await $.settings.read({ key: 'prefersReducedMotion' }).catch(() => undefined)
  ctx.isStill = reduced === true
}

export async function refresh($: $) {
  if (ctx.isBusy) return
  ctx.isBusy = true
  try {
    const list = await $.agent.list()
    const now = await $.clock.now()
    const prev = await read($, snapAtom)
    const byId = new Map(prev.agents.map(a => [a.id, a]))
    const agents = list.map(a => viewOf(a, byId.get(a.id), now))
    const anyRunning = agents.some(a => a.bucket === 'running')
    const isGallery = await read($, galleryAtom)
    // Read by the timer: poll every tick while anything moves.
    ctx.lastAnyRunning = anyRunning || isGallery
    const isMoving = anyRunning || ctx.mainWorking || isGallery
    const isChanged = isMoving || JSON.stringify(agents) !== JSON.stringify(prev.agents)
    if (!isChanged) return
    const frame = isMoving && !ctx.isStill ? (prev.frame + 1) % 10_000 : prev.frame
    const next: Snapshot = { agents, frame, now }
    await update($, snapAtom, () => next)
  } finally {
    ctx.isBusy = false
  }
}

export async function isPaneOpen($: $) {
  return (await $.ui.panes()).some(p => p.id === PANE)
}

export async function openPane($: $, focus: boolean) {
  await update($, closedAtom, () => false)
  return focus
    ? $.ui.open({ id: PANE, title: ctx.t.agentsTitle, columns: PANE_COLUMNS, focus: true })
    : $.ui.open({ id: PANE, title: ctx.t.agentsTitle, columns: PANE_COLUMNS })
}

export async function togglePane($: $) {
  if (await isPaneOpen($)) {
    await $.ui.close({ id: PANE })
    return ctx.t.paneClosed
  }
  const opened = await openPane($, false)
  return opened.isPlaced ? ctx.t.paneOpened : `${ctx.t.paneWaiting} ${opened.reason}`
}

export async function autoOpen($: $, trigger: 'plan' | 'spawn', who?: Who) {
  if (await read($, closedAtom)) return
  if (ctx.opts.autoOpen === 'any') {
    if (trigger !== 'spawn' || (await read($, autoOpenedAtom))) return
  } else if (trigger === 'spawn') {
    const flow = await read($, flowAtom)
    if (!flow || !who || !flow.plannedAgents.some(p => matches(p, who))) return
  }
  if (await isPaneOpen($)) return
  await $.ui.open({ id: PANE, title: ctx.t.agentsTitle, columns: PANE_COLUMNS })
  await update($, autoOpenedAtom, () => true)
}
