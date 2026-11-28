import type { AgentInfo, On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const NOW = 1_800_000_000_000

const AGENT: AgentInfo = {
  id: 'a1',
  description: 'scan the repo',
  type: 'Explore',
  status: 'running',
  kind: 'local_agent',
  taskStatus: 'running',
  label: 'scan the repo',
  startTime: NOW - 65_000,
  cwd: '/',
  model: 'claude-sonnet-5-5',
  effort: 'medium',
  contextWindowSize: 1_000_000,
  tokenCount: 250_000,
  tokenSamples: [],
  usage: [
    {
      model: 'claude-sonnet-5-5',
      input_tokens: 100_000,
      output_tokens: 10_000,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 0,
    },
  ],
  hasRow: true,
} as const

const PANE = {
  plugin: 'custom-progress',
  component: 'Pane',
  requestId: 'agents',
  props: {
    title: 'Agents',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

function engine(on: On, agents: readonly AgentInfo[], onOpen?: () => void) {
  on('command.register', () => ({ value: { command: 'agents-info' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__custom-progress__${(e as { name: string }).name}` } }))
  on('ui.open', () => {
    onOpen?.()
    return { value: { isPlaced: true } }
  })
  on('ui.panes', () => ({ value: [] }))
  on('agent.list', () => ({ value: [...agents] }))
  on('clock.now', () => ({ value: NOW }))
  on('settings.read', () => ({ value: {} }))
  on('clock.every', () => ({ value: undefined }))
  on('env.get', () => ({ value: 'pt_BR.UTF-8' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
}

test('orchestrator reports progress; a subagent is refused', async ($, on) => {
  engine(on, [AGENT])
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const main = await $.tool.call({
    tool: 'mcp__custom-progress__progress',
    title: 'Refactor',
    phase: 'research',
    accepted: 3,
    planned: 7,
    plannedAgents: [{ role: 'test-writer', model: 'haiku' }],
  })
  expect(main.deny).toBeUndefined()

  const worker = await $.tool.call({
    tool: 'mcp__custom-progress__progress',
    title: 'Hijack',
    phase: 'done',
    accepted: 7,
    planned: 7,
    agentId: 'a1',
  })
  expect(String(worker.deny ?? worker.text ?? '')).toContain('only the main session')

  const step = await $.tool.call({
    tool: 'mcp__custom-progress__step',
    done: 2,
    total: 5,
    note: 'reading files',
    agentId: 'a1',
  })
  expect(step.deny).toBeUndefined()

  for (const surface of ['terminal', 'desktop'] as const) {
    const band = await $.ui.mount({
      plugin: 'custom-progress',
      component: 'AbovePrompt',
      requestId: 'band',
      surface,
      props: {
        hasSurvey: false,
        isCollapsed: false,
        isWorking: true,
        maxRows: 4,
        bodyColumns: 100,
        scroll: { offset: 0, bodyRows: 4 },
        view: {},
      },
    } as never)
    // No title beside the bar: the panel shows it.
    expect(await band.find({ type: 'Text', text: /Refactor/ })).toBeUndefined()
    expect(await band.find({ type: 'Text', text: /^43%$/ })).toBeTruthy()
    expect((await band.find({ type: 'Button', key: 'crew' }))?.text).toBe('×1')
    expect(await band.find({ type: 'Button', key: 'hide' })).toBeTruthy()
    if (surface === 'terminal') {
      expect((await band.find({ type: 'Text', text: /Tarefas/ }))?.text).toBe('Tarefas 3/7')
    } else {
      // The track: the pill's words inside the SVG.
      const track = await band.find({ type: 'Svg', text: /Tarefas 3\/7/ })
      expect(String((await band.findAll({ type: 'Svg' }))[0]?.props.source)).toContain('Tarefas 3/7')
      void track
    }
    await band.unmount()

    const pane = await $.ui.mount({ ...PANE, surface })
    expect(await pane.find({ type: 'Text', text: /Em execução · 1/ })).toBeTruthy()
    expect(await pane.find({ type: 'Text', text: /Planejados · 1/ })).toBeTruthy()
    expect(await pane.find({ type: 'Text', text: /^Custo$/ })).toBeTruthy()
    // 100k in * $2 + 10k out * $10 per MTok = $0.30, shown as an estimate.
    expect(await pane.find({ type: 'Text', text: /≈\$0\.300/ })).toBeTruthy()
    // The step bar (the subagent's own report) wins over the context bar.
    expect(await pane.find({ type: 'Text', text: /2\/5 · reading files/ })).toBeTruthy()
    await pane.unmount()
  }
})

test('the band stays hidden until something is reported', async ($, on) => {
  engine(on, [])
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const band = await $.ui.mount({
    plugin: 'custom-progress',
    component: 'AbovePrompt',
    requestId: 'band',
    surface: 'terminal',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 4,
      bodyColumns: 100,
      scroll: { offset: 0, bodyRows: 4 },
      view: {},
    },
  } as never)
  expect((await band.find({ type: 'Text' }))?.text).toBe('engine')
  await band.unmount()
})

test('the critter dresses for what the agent does', async ($, on) => {
  engine(on, [AGENT])
  // The engine's own Write and Edit, which the plugin only watches.
  on('tool.call', { tool: 'Write' }, () => ({ result: {} as never }))
  on('tool.call', { tool: 'Edit' }, () => ({ result: {} as never }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const cases = [
    // The beret is purple, the dev's cap green.
    { call: { tool: 'Write', file_path: '/repo/README.md', content: 'x' }, label: /escrevendo/, hat: '#8E6CC9' },
    { call: { tool: 'Edit', file_path: '/repo/src/app.ts', old_string: 'a', new_string: 'b' }, label: /codando/, hat: '#3BAA6E' },
  ] as const

  for (const one of cases) {
    await $.tool.call({ ...one.call, agentId: 'a1' } as never)
    for (const surface of ['terminal', 'desktop'] as const) {
      const pane = await $.ui.mount({ ...PANE, surface })
      expect(await pane.find({ type: 'Text', text: one.label })).toBeTruthy()
      if (surface === 'desktop') {
        const svg = await pane.find({ type: 'Svg' })
        expect(String(svg?.props.source)).toContain(one.hat)
      } else {
        expect(await pane.find({ type: 'Raster' })).toBeTruthy()
      }
      await pane.unmount()
    }
  }
})

test('the footer button sits beside the modes and toggles the panel', async ($, on) => {
  let opens = 0
  engine(on, [AGENT], () => {
    opens += 1
  })
  // The engine's own footer labels.
  on('ui.render', { component: 'SessionMode' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text dimColor>focus</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const footer = await $.ui.mount({
      plugin: 'custom-progress',
      component: 'SessionMode',
      requestId: 'footer',
      surface,
      props: { modes: ['focus'] },
    } as never)
    expect(await footer.find({ type: 'Text', text: /^focus$/ })).toBeTruthy()
    expect((await footer.find({ type: 'Button', key: 'agents-footer' }))?.text).toBe('● Agentes ×1')
    const before = opens
    await footer.press({ key: 'agents-footer' })
    expect(opens).toBe(before + 1)
    await footer.unmount()
  }
})

test('the desktop right-click menu offers the panel', async ($, on) => {
  engine(on, [AGENT])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const menu = await $.ui.mount({
    plugin: 'custom-progress',
    component: 'ContextMenu',
    requestId: 'menu',
    surface: 'desktop',
    props: {},
  } as never)
  const row = await menu.find({ type: 'Button', key: 'agents-menu' })
  expect(row?.text).toContain('Abrir painel de agentes')
  expect(row?.text).toContain('Equipe: 1')
  await menu.unmount()
})
