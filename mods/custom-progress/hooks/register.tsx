import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Activity, ActivityKind, FlowState, StepReport } from '../types'
import { activityLabel, langFrom, strings } from './i18n'
import { glyph } from './mascots'
import { ACCENT, trackSvg, trackText } from './track'
import { gallery, panel, sprite, widget } from './view'
import type { Els, PanelData } from './view'
import {
  PANE,
  PLUGIN,
  PROGRESS_TOOL,
  STEP_REMINDER,
  STEP_TOOL,
  TICK_MS,
  autoOpen,
  classify,
  ctx,
  isPaneOpen,
  kindNow,
  matches,
  num,
  openPane,
  plannedFrom,
  refresh,
  resolveLanguage,
  resolveMotion,
  str,
  togglePane,
} from './runtime'

// The same references runtime.ts declares: one value each in $.state.
const flowAtom = atom({ plugin: 'custom-progress', key: 'flow' } as const, null, { shape: 'flow-1' })
const stepsAtom = atom({ plugin: 'custom-progress', key: 'steps' } as const, {}, { shape: 'steps-1' })
const snapAtom = atom(
  { plugin: 'custom-progress', key: 'snapshot' } as const,
  { agents: [], frame: 0, now: 0 },
  { shape: 'snapshot-3' },
)
const closedAtom = atom({ plugin: 'custom-progress', key: 'closedByPerson' } as const, false)
const activityAtom = atom({ plugin: 'custom-progress', key: 'activity' } as const, {}, { shape: 'activity-1' })
const bandHiddenAtom = atom({ plugin: 'custom-progress', key: 'bandHidden' } as const, false)
const galleryAtom = atom({ plugin: 'custom-progress', key: 'isGallery' } as const, false)
const viewAtom = atom(
  { plugin: 'custom-progress', key: 'view' } as const,
  { isCompact: false, isFinishedOpen: true },
  { shape: 'view-1' },
)

/** How long a finished flow's band stays up before it hides itself. */
const HIDE_AFTER_MS = 15_000
const ENDED = new Set(['completed', 'failed', 'killed'])

/** Hides the band once every task is accepted and no agent still runs. */
async function hideIfFinished($: EngineInterface) {
  const flow = await read($, flowAtom)
  if (!flow || flow.planned === 0 || flow.accepted < flow.planned) return
  const agents = await $.agent.list()
  if (agents.some(a => !ENDED.has(a.status))) return
  await update($, bandHiddenAtom, () => true)
}

function hideLater($: EngineInterface) {
  $.clock.after(HIDE_AFTER_MS, () => void hideIfFinished($).catch(() => undefined))
}

export const register: Register = (on, options) => {
  ctx.opts = {
    language: String(options.language ?? 'auto'),
    autoOpen: String(options.autoOpen ?? 'filtered'),
    animations: String(options.animations ?? 'auto'),
  }
  ctx.lang = langFrom(ctx.opts.language) ?? 'en'
  ctx.t = strings(ctx.lang)
  ctx.isStill = ctx.opts.animations === 'off'

  on('session.start', async ($, e, next) => {
    await resolveLanguage($)
    await resolveMotion($)

    await $.tool.register({
      name: 'progress',
      description:
        "Report the overall progress of the current multi-agent flow to the user's progress bar. " +
        'Main session (orchestrator) only: calls from subagents are rejected. Call it when you plan the work ' +
        '(pass plannedAgents), when the phase changes, and whenever tasks are accepted. ' +
        '`accepted` = tasks finished and accepted so far, `planned` = total tasks planned.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short title of the whole flow.' },
          phase: { type: 'string', description: 'Current phase, e.g. "research", "implementation", "review".' },
          accepted: { type: 'number', description: 'Tasks completed and accepted so far.' },
          planned: { type: 'number', description: 'Total tasks planned.' },
          plannedAgents: {
            type: 'array',
            description: 'Optional: subagents you still plan to start.',
            items: {
              type: 'object',
              properties: {
                role: { type: 'string', description: 'Agent name or type, e.g. "Explore" or "test-writer".' },
                title: { type: 'string', description: 'The task, as you will describe the agent when you start it.' },
                model: { type: 'string', description: 'Model alias you intend to use (opus, sonnet, haiku).' },
                effort: { type: 'string', description: 'Effort you intend: low, medium, high, xhigh or max.' },
                note: { type: 'string', description: 'What it will do, a few words.' },
                after: {
                  type: 'array',
                  items: { type: 'number' },
                  description: '1-based places in plannedAgents this one waits for.',
                },
              },
              required: ['role'],
            },
          },
        },
        required: ['title', 'phase', 'accepted', 'planned'],
      },
      isDeferred: false,
    })

    await $.tool.register({
      name: 'step',
      description:
        'Subagents: report your own progress to the user. `done` / `total` are your step counts, ' +
        '`note` a short line (under 60 characters) of what you are doing now. Call it when you start, ' +
        'after each meaningful step, and right before you finish.',
      inputSchema: {
        type: 'object',
        properties: {
          done: { type: 'number', description: 'Steps finished.' },
          total: { type: 'number', description: 'Steps planned in all.' },
          note: { type: 'string', description: 'What you are doing now, under 60 characters.' },
        },
        required: ['done', 'total', 'note'],
      },
      isDeferred: false,
    })

    await $.command.register({
      name: 'agents-info',
      description:
        'Toggle the Agents panel (subagents, steps, context, estimated cost); "open" opens/focuses it, "mascotes" shows every mascot, "limpar" clears the flow',
      argumentHint: '[open | mascotes | limpar]',
    })

    $.clock.every(TICK_MS, () => {
      ctx.ticks += 1
      // Idle: poll every 2 s. Running: every tick, which also drives the animation.
      if (ctx.lastAnyRunning || ctx.mainWorking || ctx.ticks % 4 === 0) void refresh($).catch(() => undefined)
    })
    void refresh($).catch(() => undefined)
    // A flow that finished before this load leaves no band behind.
    void hideIfFinished($).catch(() => undefined)

    return next(e)
  })

  // Only the orchestrator sees `progress`; only subagents see `step`.
  on('tool.offer', { tool: PROGRESS_TOOL }, ($, e, next) => (e.agentId ? { isOffered: false } : next(e)))
  on('tool.offer', { tool: STEP_TOOL }, ($, e, next) => (e.agentId ? next(e) : { isOffered: false }))

  on('tool.run', { tool: PROGRESS_TOOL }, async ($, e) => {
    if (e.agentId) {
      return { deny: `${PLUGIN}: only the main session may report the flow's progress; use ${STEP_TOOL} instead.` }
    }
    const input = e as unknown as Record<string, unknown>
    const prev = await read($, flowAtom)
    const accepted = num(input.accepted)
    const flow: FlowState = {
      title: str(input.title, 80) || prev?.title || 'Flow',
      phase: str(input.phase, 60),
      accepted,
      planned: Math.max(accepted, num(input.planned)),
      plannedAgents: Array.isArray(input.plannedAgents) ? plannedFrom(input.plannedAgents) : (prev?.plannedAgents ?? []),
      updatedAt: await $.clock.now(),
    }
    await update($, flowAtom, () => flow)
    await update($, bandHiddenAtom, () => false)

    const isNewPlan = (!prev || prev.planned === 0) && (flow.planned > 0 || flow.plannedAgents.length > 0)
    if (isNewPlan) void autoOpen($, 'plan').catch(() => undefined)
    if (flow.planned > 0 && flow.accepted >= flow.planned) hideLater($)

    return { result: `Progress recorded: ${flow.accepted}/${flow.planned} · ${flow.phase}` }
  })

  on('tool.run', { tool: STEP_TOOL }, async ($, e) => {
    const agentId = e.agentId
    if (!agentId) {
      return { deny: `${PLUGIN}: ${STEP_TOOL} is for subagents; the main session reports with ${PROGRESS_TOOL}.` }
    }
    const input = e as unknown as Record<string, unknown>
    const total = num(input.total)
    const done = num(input.done)
    const report: StepReport = {
      done: total > 0 ? Math.min(done, total) : done,
      total,
      note: str(input.note, 80),
      at: await $.clock.now(),
    }
    await update($, stepsAtom, steps => ({ ...steps, [agentId]: report }))

    return { result: `Step recorded: ${report.done}/${report.total}` }
  })

  on('agent.spawn', async ($, e, next) => {
    const canRewrite = e.resume === undefined && !e.prompt.includes(STEP_TOOL)
    const started = await next(canRewrite ? { ...e, prompt: e.prompt + STEP_REMINDER } : e)
    if (started.deny === undefined && started.agentId) {
      const who = { name: e.name ?? '', type: e.subagentType, description: e.description }
      void update($, bandHiddenAtom, () => false).catch(() => undefined)
      void autoOpen($, 'spawn', who).catch(() => undefined)
      void refresh($).catch(() => undefined)
    }
    return started
  }).catch(($, e, next) => next(e))

  // Dress the critter of whichever loop made the call; the call itself passes
  // through untouched.
  on('tool.call', async ($, e, next) => {
    const kind = classify(String(e.tool), e as unknown as Record<string, unknown>)
    if (kind !== null) {
      const who = e.agentId ?? 'main'
      const act: Activity = { kind, tool: String(e.tool), at: await $.clock.now() }
      void update($, activityAtom, all => ({ ...all, [who]: act })).catch(() => undefined)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) ctx.mainWorking = true
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId) {
      void refresh($).catch(() => undefined)
      // The last agent may end after the last progress report.
      hideLater($)
    } else {
      ctx.mainWorking = false
      // A write the band reads, so it redraws without the orchestrator's critter.
      const act: Activity = { kind: 'done', tool: '', at: await $.clock.now() }
      void update($, activityAtom, all => ({ ...all, main: act })).catch(() => undefined)
    }
    return next(e)
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE && e.origin.kind === 'person') await update($, closedAtom, () => true)
    return next(e)
  })

  on('command.run', { command: 'agents-info' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const where = () =>
      ctx.lastPane
        ? ` (${ctx.t.paneAt}: ${ctx.lastPane.placement}, ${ctx.lastPane.columns} ${ctx.t.columns}, ${ctx.lastPane.surface})`
        : ''
    if (['limpar', 'clear', 'reset', 'limpiar'].includes(arg)) {
      await update($, flowAtom, () => null)
      await update($, stepsAtom, () => ({}))
      await update($, galleryAtom, () => false)
      // Stays hidden until the next progress report or subagent.
      await update($, bandHiddenAtom, () => true)
      return { text: ctx.t.cleared }
    }
    if (['mascotes', 'mascots', 'mascotas', 'gallery'].includes(arg)) {
      await update($, galleryAtom, () => true)
      const opened = await openPane($, true)
      void refresh($).catch(() => undefined)
      return { text: opened.isPlaced ? `${ctx.t.gallery}: ${ctx.t.paneOpened}` : `${ctx.t.paneWaiting} ${opened.reason}` }
    }
    await update($, galleryAtom, () => false)
    if (arg === 'open') {
      const opened = await openPane($, true)
      return { text: opened.isPlaced ? ctx.t.paneOpened + where() : `${ctx.t.paneWaiting} ${opened.reason}` }
    }
    return { text: (await togglePane($)) + where() }
  })

  // ── Band above the prompt ────────────────────────────────────────────────
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const flow = await read($, flowAtom)
    const snap = await read($, snapAtom)
    const activity = await read($, activityAtom)
    const isHidden = await read($, bandHiddenAtom)
    if (e.props.hasSurvey || isHidden || (flow === null && snap.agents.length === 0)) return next(e)

    const t = ctx.t
    const els = $.ui.resolve(e) as unknown as Els
    const { Box, Text, Button } = els
    const running = snap.agents.filter(a => a.bucket === 'running')
    const crew = running.length
    const done = flow ? flow.accepted : snap.agents.filter(a => a.bucket === 'finished').length
    const total = flow ? flow.planned : snap.agents.length
    const pct = total > 0 ? Math.round((done / total) * 100) : 0
    const title = flow ? flow.title : t.agentsTitle
    const label = `${t.tasksCap} ${done}/${total}`
    const first = running[0]
    const kind: ActivityKind = first
      ? kindNow(activity[first.id], first, snap.now)
      : ctx.mainWorking
        ? kindNow(activity.main, {}, snap.now)
        : total > 0 && done >= total
          ? 'done'
          : 'idle'
    const cols = e.props.bodyColumns
    const sprites = { surface: e.surface, columns: 0, frame: snap.frame, isStill: ctx.isStill }

    const crewButton = (
      <Button key="crew" plain onPress={() => togglePane($)}>
        {`×${crew}`}
      </Button>
    )
    const closeButton = (
      <Button key="hide" plain role="dismiss" onPress={() => update($, bandHiddenAtom, () => true)}>
        ✕
      </Button>
    )

    if (e.surface !== 'terminal' && els.Svg) {
      const { Svg } = els
      // About 8 px a cell; the rest of the row takes the figures and buttons.
      // No title here: the panel shows it.
      const trackPx = Math.max(120, (cols - 16) * 8)
      return (
        <Box flexDirection="row" alignItems="center" gap={1}>
          <Svg
            source={trackSvg({ width: trackPx, done, total, label, isStill: ctx.isStill, seed: title })}
            alt={`${label} · ${pct}%`}
            width={trackPx}
            height={22}
          />
          <Text dimColor>{`${pct}%`}</Text>
          {sprite(els, sprites, 'band', kind, { px: 24 })}
          {crewButton}
          {closeButton}
        </Box>
      )
    }

    const trackCols = Math.max(6, Math.min(48, cols - label.length - 18))
    return (
      <Box flexDirection="row" gap={1}>
        <Text color={ACCENT}>{trackText(done, total, trackCols)}</Text>
        <Text weight="bold" color={ACCENT}>{label}</Text>
        <Text dimColor>{`${pct}%`}</Text>
        <Text color="claude">{glyph(kind)}</Text>
        {crewButton}
        {closeButton}
      </Box>
    )
  })

  // ── Footer button: always there, at the right of the prompt footer ───────
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    const engine = await next(e)
    const snap = await read($, snapAtom)
    const { Box, Text, Button } = $.ui.resolve(e)
    const crew = snap.agents.filter(a => a.bucket === 'running').length
    const t = ctx.t

    return (
      <Box flexDirection="row" gap={1}>
        {engine}
        <Button key="agents-footer" plain onPress={() => togglePane($)}>
          <Text color={crew > 0 ? ACCENT : 'inactive'}>●</Text>
          {` ${t.agentsTitle}`}
          {crew > 0 ? <Text color={ACCENT}>{` ×${crew}`}</Text> : ''}
        </Button>
      </Box>
    )
  }).catch(($, e, next) => next(e))

  // ── Desktop right-click menu ─────────────────────────────────────────────
  on('ui.render', { component: 'ContextMenu' }, async ($, e) => {
    const flow = await read($, flowAtom)
    const snap = await read($, snapAtom)
    const { Button, Text } = $.ui.resolve(e)
    const t = ctx.t
    const isOpen = await isPaneOpen($)
    const crew = snap.agents.filter(a => a.bucket === 'running').length
    const detail = [
      `${t.crew}: ${crew}`,
      flow && flow.planned > 0 ? `${t.tasksCap} ${flow.accepted}/${flow.planned}` : null,
    ]
      .filter(Boolean)
      .join(' · ')

    return (
      <Button key="agents-menu" onPress={() => togglePane($)}>
        {isOpen ? t.closePanel : t.openPanel}
        <Text dimColor>{detail}</Text>
      </Button>
    )
  })

  // ── Agents panel ─────────────────────────────────────────────────────────
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e) as unknown as Els
    const flow = await read($, flowAtom)
    const snap = await read($, snapAtom)
    const steps = await read($, stepsAtom)
    const activity = await read($, activityAtom)
    const view = await read($, viewAtom)
    const isGallery = await read($, galleryAtom)
    ctx.lastPane = { placement: e.props.placement, columns: e.props.bodyColumns, surface: e.surface }

    const kinds: Record<string, ActivityKind> = {}
    for (const a of snap.agents) kinds[a.id] = kindNow(activity[a.id], a, snap.now)

    // Each started agent claims the first planned entry it matches.
    const left = (flow?.plannedAgents ?? []).map((plan, i) => ({ place: i + 1, plan }))
    for (const a of snap.agents) {
      const i = left.findIndex(p => matches(p.plan, a))
      if (i >= 0) left.splice(i, 1)
    }

    const data: PanelData = {
      surface: e.surface,
      placement: e.props.placement,
      columns: e.props.bodyColumns,
      t: ctx.t,
      isStill: ctx.isStill,
      frame: snap.frame,
      now: snap.now,
      flow,
      agents: snap.agents,
      planned: left,
      steps,
      kinds,
      mainKind: ctx.mainWorking ? kindNow(activity.main, {}, snap.now) : null,
      view,
      isGallery,
      onToggleCompact: () => update($, viewAtom, v => ({ ...v, isCompact: !v.isCompact })),
      onToggleFinished: () => update($, viewAtom, v => ({ ...v, isFinishedOpen: !v.isFinishedOpen })),
      onBack: () => update($, galleryAtom, () => false),
    }

    if (isGallery) return gallery(els, data)
    if (e.props.placement === 'widget') return widget(els, data)
    return panel(els, data)
  })
}
