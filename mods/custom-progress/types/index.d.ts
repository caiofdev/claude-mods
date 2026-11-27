export type PlannedAgent = {
  role: string
  title?: string
  model?: string
  effort?: string
  note?: string
  /** 1-based places in the plan this one waits for. */
  after?: number[]
}

export type PanelView = { isCompact: boolean; isFinishedOpen: boolean }

export type FlowState = {
  title: string
  phase: string
  accepted: number
  planned: number
  plannedAgents: PlannedAgent[]
  updatedAt: number
}

export type StepReport = { done: number; total: number; note: string; at: number }

export type AgentBucket = 'running' | 'finished'

export type AgentView = {
  id: string
  name: string
  description: string
  type: string
  status: string
  bucket: AgentBucket
  isFailed: boolean
  model: string
  effort: string
  startedAt: number
  endedAt: number | null
  contextFill: number | null
  /** Tokens in its context now. */
  contextTokens: number
  /** Every token its requests counted: input, output, cache reads and writes. */
  totalTokens: number
  costUsd: number | null
  costIsEngine: boolean
}

export type Snapshot = { agents: AgentView[]; frame: number; now: number }

export type ActivityKind =
  | 'writer'
  | 'dev'
  | 'terminal'
  | 'reader'
  | 'web'
  | 'manager'
  | 'planner'
  | 'thinker'
  | 'working'
  | 'done'
  | 'failed'
  | 'idle'

/** What one loop last did: `main` for the orchestrator, else an agent id. */
export type Activity = { kind: ActivityKind; tool: string; at: number }

declare module 'claude-code' {
  interface PluginState {
    'custom-progress': {
      flow: Shaped<FlowState | null>
      steps: Shaped<Record<string, StepReport>>
      snapshot: Shaped<Snapshot>
      activity: Shaped<Record<string, Activity>>
      isGallery: boolean
      bandHidden: boolean
      view: Shaped<PanelView>
      autoOpened: boolean
      closedByPerson: boolean
    }
  }
}
