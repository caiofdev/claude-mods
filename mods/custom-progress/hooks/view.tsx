// The Agents panel, drawn from plain data and the surface's element table.
// No `$` here: register.tsx reads the state and hands over the handlers.

import type {
  BoxProps,
  ButtonProps,
  ElementConstructor,
  ProgressProps,
  RasterProps,
  SvgProps,
  TextProps,
} from 'claude-code'

import type { Activity, ActivityKind, AgentView, FlowState, PanelView, PlannedAgent, StepReport } from '../types'
import { TIER_COLOR, activityLabel, tierLabel, tierOfEffort } from './i18n'
import type { Strings } from './i18n'
import { ALL_KINDS, glyph } from './mascots'
import { formatUsd, shortModel } from './prices'
import { spriteCells, spriteSvg } from './sprites'

export type Els = {
  Box: ElementConstructor<BoxProps>
  Text: ElementConstructor<TextProps>
  Button: ElementConstructor<ButtonProps>
  Progress: ElementConstructor<ProgressProps>
  Svg?: ElementConstructor<SvgProps>
  Raster?: ElementConstructor<RasterProps>
}

export type PanelData = {
  surface: string
  placement: string
  columns: number
  t: Strings
  isStill: boolean
  frame: number
  now: number
  flow: FlowState | null
  agents: readonly AgentView[]
  planned: readonly { place: number; plan: PlannedAgent }[]
  steps: Readonly<Record<string, StepReport>>
  kinds: Readonly<Record<string, ActivityKind>>
  mainKind: ActivityKind | null
  view: PanelView
  isGallery: boolean
  onToggleCompact: () => unknown
  onToggleFinished: () => unknown
  onBack: () => unknown
}

const SPRITE_PX = 34

export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`
  return String(n)
}

export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** A sprite as the surface draws pictures: SVG, terminal cells, or one glyph. */
export function sprite(
  els: Els,
  d: Pick<PanelData, 'surface' | 'columns' | 'frame' | 'isStill'>,
  key: string,
  kind: ActivityKind,
  options: { dim?: boolean; px?: number } = {},
) {
  const { Text, Svg, Raster } = els
  if (d.surface === 'terminal' && Raster && d.columns >= 34) {
    const cells = spriteCells(kind, d.isStill ? 0 : d.frame, options.dim)
    return <Raster key={`sprite-${key}`} columns={cells.columns} rows={cells.rows} cells={cells.cells} />
  }
  if (d.surface !== 'terminal' && Svg) {
    const px = options.px ?? SPRITE_PX
    return (
      <Svg
        source={spriteSvg(kind, d.isStill, options.dim ? 0.45 : 1)}
        alt={kind}
        width={px}
        height={Math.round((px * 13) / 14)}
      />
    )
  }
  return <Text color={options.dim ? 'inactive' : 'claude'}>{glyph(kind)}</Text>
}

function statusOf(a: AgentView): { icon: string; color: string } {
  if (a.bucket === 'running') return { icon: '●', color: 'success' }
  return a.isFailed ? { icon: '✗', color: 'error' } : { icon: '✓', color: 'success' }
}

function agentRow(els: Els, d: PanelData, a: AgentView) {
  const { Box, Text, Progress } = els
  const t = d.t
  const tier = tierOfEffort(a.effort)
  const color = TIER_COLOR[tier]
  const status = statusOf(a)
  const kind = d.kinds[a.id] ?? 'thinker'
  const step = d.steps[a.id]
  const title = a.description || a.name || a.type
  const until = a.endedAt ?? d.now
  const ctxPct = a.contextFill === null ? null : `ctx ${Math.round(a.contextFill * 100)}%`
  const right = [ctxPct, fmtTokens(a.contextTokens), `≈${formatUsd(a.costUsd)}`, fmtClock(until - a.startedAt)]
    .filter(Boolean)
    .join(' · ')
  const left = step && step.total > 0 ? `${step.done}/${step.total}${step.note ? ' · ' + step.note : ''}` : activityLabel(t, kind)
  const isRunning = a.bucket === 'running'

  return (
    <Box key={a.id} flexDirection="row" gap={1} marginBottom={1}>
      {d.view.isCompact ? null : sprite(els, d, a.id, kind)}
      <Box flexDirection="column" flexGrow={1}>
        <Box flexDirection="row" justifyContent="space-between">
          <Text weight="bold" wrap="truncate-end">
            {title}
          </Text>
          <Text color={status.color}>{` ${status.icon}`}</Text>
        </Box>
        <Box flexDirection="row">
          <Text color={color}>{tierLabel(t, tier)}</Text>
          <Text dimColor>{` ${shortModel(a.model)}${a.effort ? ' · ' + a.effort : ''}`}</Text>
          {isRunning ? <Text color="claude">{` · ${activityLabel(t, kind)}`}</Text> : null}
        </Box>
        {d.view.isCompact ? null : step && step.total > 0 ? (
          <Progress label={left} value={step.done} max={step.total} valueText={right} color={color} />
        ) : (
          <Progress
            label={left}
            value={a.bucket === 'finished' ? 1 : Math.min(1, a.contextFill ?? 0)}
            valueText={right}
            color={a.bucket === 'finished' ? color : 'inactive'}
          />
        )}
      </Box>
    </Box>
  )
}

function plannedRow(els: Els, d: PanelData, place: number, p: PlannedAgent) {
  const { Box, Text } = els
  const t = d.t
  const tier = tierOfEffort(p.effort ?? '')
  const meta = [shortModel(p.model), p.effort ?? null, p.after?.length ? `${t.after} ${p.after.join(', ')}` : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <Box key={`planned-${place}`} flexDirection="row" gap={1} marginBottom={1}>
      {d.view.isCompact ? null : sprite(els, d, `planned-${place}`, 'reader', { dim: true })}
      <Box flexDirection="column" flexGrow={1}>
        <Box flexDirection="row" justifyContent="space-between">
          <Text weight="bold" dimColor wrap="truncate-end">
            {`${place}. ${p.title ?? p.role}`}
          </Text>
          <Text dimColor> ◷</Text>
        </Box>
        <Box flexDirection="row">
          <Text color={TIER_COLOR[tier]}>{tierLabel(t, tier)}</Text>
          <Text dimColor>{` ${meta}`}</Text>
        </Box>
        {p.note ? <Text dimColor>{p.note}</Text> : null}
      </Box>
    </Box>
  )
}

function statCard(els: Els, key: string, label: string, value: string) {
  const { Box, Text } = els
  return (
    <Box key={key} flexDirection="column" flexGrow={1} borderStyle="round" borderDimColor paddingX={1}>
      <Text dimColor size="caption">
        {label}
      </Text>
      <Text weight="bold" size="heading">
        {value}
      </Text>
    </Box>
  )
}

export function gallery(els: Els, d: PanelData) {
  const { Box, Text, Button } = els
  return (
    <Box flexDirection="column">
      <Box flexDirection="row" justifyContent="space-between" marginBottom={1}>
        <Text weight="bold" size="heading">
          {d.t.gallery}
        </Text>
        <Button key="back" plain onPress={d.onBack}>
          {d.t.back}
        </Button>
      </Box>
      <Box flexDirection="row" flexWrap="wrap" gap={1}>
        {ALL_KINDS.map(kind => (
          <Box key={`g-${kind}`} flexDirection="column" alignItems="center" width={d.surface === 'terminal' ? 16 : 96}>
            {sprite(els, d, `g-${kind}`, kind, { px: 48 })}
            <Text dimColor size="caption">
              {activityLabel(d.t, kind)}
            </Text>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

export function widget(els: Els, d: PanelData) {
  const { Box, Text } = els
  const running = d.agents.filter(a => a.bucket === 'running')
  const first = running[0]
  const kind = first ? (d.kinds[first.id] ?? 'thinker') : (d.mainKind ?? 'idle')
  const cost = d.agents.reduce((n, a) => n + (a.costUsd ?? 0), 0)
  return (
    <Box flexDirection="row" gap={1}>
      {sprite(els, d, 'widget', kind, { px: 28 })}
      <Box flexDirection="column">
        <Text weight="bold">{`${d.t.crew}: ${running.length}`}</Text>
        <Text dimColor>{d.flow ? `${d.flow.accepted}/${d.flow.planned} ${d.t.tasks}` : activityLabel(d.t, kind)}</Text>
        <Text dimColor size="caption">{`≈${formatUsd(cost)}`}</Text>
      </Box>
    </Box>
  )
}

export function panel(els: Els, d: PanelData) {
  const { Box, Text, Button } = els
  const t = d.t
  const running = d.agents.filter(a => a.bucket === 'running')
  const finished = d.agents.filter(a => a.bucket === 'finished')
  const cost = d.agents.reduce((n, a) => n + (a.costUsd ?? 0), 0)
  const tokens = d.agents.reduce((n, a) => n + a.totalTokens, 0)
  const firstStart = d.agents.reduce((n, a) => Math.min(n, a.startedAt), Number.POSITIVE_INFINITY)
  const lastEnd = running.length > 0 ? d.now : d.agents.reduce((n, a) => Math.max(n, a.endedAt ?? 0), 0)
  const time = Number.isFinite(firstStart) && lastEnd > 0 ? fmtClock(lastEnd - firstStart) : '0:00'
  const title = d.flow ? d.flow.title : t.agentsTitle

  return (
    <Box flexDirection="column">
      <Text weight="bold" size="heading">
        {title}
      </Text>
      {d.flow?.phase ? <Text dimColor>{`${d.flow.phase} · ${d.flow.accepted}/${d.flow.planned} ${t.tasks}`}</Text> : null}

      <Box flexDirection="row" gap={1} marginTop={1} marginBottom={1}>
        {statCard(els, 'cost', t.cost, `≈${formatUsd(cost)}`)}
        {statCard(els, 'tokens', t.tokens, fmtTokens(tokens))}
        {statCard(els, 'time', t.time, time)}
      </Box>

      <Button key="collapse" plain onPress={d.onToggleCompact}>
        <Text dimColor>{d.view.isCompact ? t.expand : t.collapse}</Text>
      </Button>

      {d.agents.length === 0 && d.planned.length === 0 ? <Text dimColor>{t.none}</Text> : null}

      {running.length > 0 ? <Text dimColor>{`${t.running} · ${running.length}`}</Text> : null}
      {running.map(a => agentRow(els, d, a))}

      {finished.length > 0 ? (
        <Button key="finished" plain onPress={d.onToggleFinished}>
          {d.view.isFinishedOpen ? '▾ ' : '▸ '}
          <Text dimColor>{`${t.finished} · ${finished.length}`}</Text>
        </Button>
      ) : null}
      {d.view.isFinishedOpen ? finished.map(a => agentRow(els, d, a)) : null}

      {d.planned.length > 0 ? <Text dimColor>{`${t.planned} · ${d.planned.length}`}</Text> : null}
      {d.planned.map(p => plannedRow(els, d, p.place, p.plan))}

      {d.mainKind ? (
        <Box flexDirection="row" justifyContent="flex-end" alignItems="center" gap={1}>
          <Text dimColor size="caption">{`${t.orchestrator} · ${activityLabel(t, d.mainKind)}`}</Text>
          {sprite(els, d, 'main', d.mainKind, { px: 26 })}
        </Box>
      ) : null}

      <Text dimColor size="caption">
        {t.estimateNote}
      </Text>
    </Box>
  )
}

export type { Activity }
