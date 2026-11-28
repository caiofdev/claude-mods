export type Lang = 'en' | 'pt' | 'es'

const STRINGS = {
  en: {
    openPanel: 'Open agents panel',
    closePanel: 'Close agents panel',
    cleared: 'Flow cleared; the band comes back with the next progress report.',
    tasksCap: 'Tasks',
    cost: 'Cost',
    tokens: 'Tokens',
    time: 'Time',
    collapse: 'Collapse',
    expand: 'Expand',
    tier_light: 'light',
    tier_medium: 'medium',
    tier_careful: 'careful',
    tier_heavy: 'heavy',
    after: 'after',
    gallery: 'Mascots',
    back: 'Back to agents',
    paneAt: 'panel',
    columns: 'columns',
    tasks: 'tasks',
    crew: 'Crew',
    agentsTitle: 'Agents',
    running: 'Running',
    finished: 'Finished',
    planned: 'Planned',
    none: 'No subagents yet.',
    steps: 'steps',
    context: 'context',
    estimate: 'est.',
    estimateNote: 'Costs are client-side estimates from token counts (cache writes at the 1h rate), not a bill.',
    total: 'Total',
    failed: 'failed',
    idle: 'idle',
    flow: 'Flow',
    noFlow: 'No plan reported',
    paneOpened: 'Agents panel opened.',
    paneClosed: 'Agents panel closed.',
    paneWaiting: 'Agents panel is open but not drawn yet:',
    orchestrator: 'Orchestrator',
    act_writer: 'writing',
    act_dev: 'coding',
    act_terminal: 'in the terminal',
    act_reader: 'reading',
    act_web: 'on the web',
    act_manager: 'delegating',
    act_planner: 'planning',
    act_thinker: 'thinking',
    act_working: 'working',
    act_done: 'done',
    act_failed: 'failed',
    act_idle: 'idle',
  },
  pt: {
    openPanel: 'Abrir painel de agentes',
    closePanel: 'Fechar painel de agentes',
    cleared: 'Fluxo limpo; a barra volta no próximo progresso reportado.',
    tasksCap: 'Tarefas',
    cost: 'Custo',
    tokens: 'Tokens',
    time: 'Tempo',
    collapse: 'Recolher',
    expand: 'Expandir',
    tier_light: 'leve',
    tier_medium: 'médio',
    tier_careful: 'cuidadoso',
    tier_heavy: 'pesado',
    after: 'após',
    gallery: 'Mascotes',
    back: 'Voltar aos agentes',
    paneAt: 'painel',
    columns: 'colunas',
    tasks: 'tarefas',
    crew: 'Equipe',
    agentsTitle: 'Agentes',
    running: 'Em execução',
    finished: 'Concluídos',
    planned: 'Planejados',
    none: 'Nenhum subagente ainda.',
    steps: 'passos',
    context: 'contexto',
    estimate: 'est.',
    estimateNote: 'Custos são estimativas locais a partir dos tokens (escrita de cache na taxa de 1h), não uma fatura.',
    total: 'Total',
    failed: 'falhou',
    idle: 'ocioso',
    flow: 'Fluxo',
    noFlow: 'Nenhum plano reportado',
    paneOpened: 'Painel de agentes aberto.',
    paneClosed: 'Painel de agentes fechado.',
    paneWaiting: 'Painel de agentes aberto, mas ainda não exibido:',
    orchestrator: 'Orquestrador',
    act_writer: 'escrevendo',
    act_dev: 'codando',
    act_terminal: 'no terminal',
    act_reader: 'lendo',
    act_web: 'na web',
    act_manager: 'delegando',
    act_planner: 'planejando',
    act_thinker: 'pensando',
    act_working: 'trabalhando',
    act_done: 'concluído',
    act_failed: 'falhou',
    act_idle: 'ocioso',
  },
  es: {
    openPanel: 'Abrir panel de agentes',
    closePanel: 'Cerrar panel de agentes',
    cleared: 'Flujo borrado; la barra vuelve con el próximo progreso.',
    tasksCap: 'Tareas',
    cost: 'Costo',
    tokens: 'Tokens',
    time: 'Tiempo',
    collapse: 'Contraer',
    expand: 'Expandir',
    tier_light: 'ligero',
    tier_medium: 'medio',
    tier_careful: 'cuidadoso',
    tier_heavy: 'pesado',
    after: 'tras',
    gallery: 'Mascotas',
    back: 'Volver a los agentes',
    paneAt: 'panel',
    columns: 'columnas',
    tasks: 'tareas',
    crew: 'Equipo',
    agentsTitle: 'Agentes',
    running: 'En ejecución',
    finished: 'Terminados',
    planned: 'Planificados',
    none: 'Aún no hay subagentes.',
    steps: 'pasos',
    context: 'contexto',
    estimate: 'est.',
    estimateNote: 'Los costos son estimaciones locales a partir de tokens (escritura de caché a la tarifa de 1h), no una factura.',
    total: 'Total',
    failed: 'falló',
    idle: 'inactivo',
    flow: 'Flujo',
    noFlow: 'Ningún plan reportado',
    paneOpened: 'Panel de agentes abierto.',
    paneClosed: 'Panel de agentes cerrado.',
    paneWaiting: 'Panel de agentes abierto, aún sin mostrar:',
    orchestrator: 'Orquestador',
    act_writer: 'escribiendo',
    act_dev: 'programando',
    act_terminal: 'en la terminal',
    act_reader: 'leyendo',
    act_web: 'en la web',
    act_manager: 'delegando',
    act_planner: 'planificando',
    act_thinker: 'pensando',
    act_working: 'trabajando',
    act_done: 'terminado',
    act_failed: 'falló',
    act_idle: 'inactivo',
  },
} as const

export type Strings = { [K in keyof (typeof STRINGS)['en']]: string }

export function strings(lang: Lang): Strings {
  return STRINGS[lang]
}

export function activityLabel(t: Strings, kind: string): string {
  const key = `act_${kind}` as keyof Strings
  return t[key] ?? kind
}

/** Maps `pt_BR.UTF-8`, `portuguese`, `Português`, `es-ES`... to a Lang. */
export function langFrom(value: string | undefined | null): Lang | null {
  if (!value) return null
  const v = value.toLowerCase().trim()
  if (v === '' || v === 'c' || v === 'posix') return null
  if (/^(pt|portug)/.test(v)) return 'pt'
  if (/^(es|spanish|espa)/.test(v)) return 'es'
  if (/^(en|english)/.test(v)) return 'en'
  return null
}

export type Tier = 'light' | 'medium' | 'careful' | 'heavy'

/** low -> light, medium -> medium, high -> careful, xhigh / max -> heavy. */
export function tierOfEffort(effort: string): Tier {
  const e = effort.toLowerCase()
  if (e === 'low') return 'light'
  if (e === 'high') return 'careful'
  if (e === 'xhigh' || e === 'max') return 'heavy'
  return 'medium'
}

export const TIER_COLOR: Record<Tier, string> = {
  light: '#3BAA6E',
  medium: '#4A90E2',
  careful: '#E0A030',
  heavy: '#D9534F',
}

export function tierLabel(t: Strings, tier: Tier): string {
  return t[`tier_${tier}` as keyof Strings]
}
