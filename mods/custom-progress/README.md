# custom-progress

Um mod do Claude Code com uma barra de progresso acima do prompt e um painel de agentes que atualiza ao vivo enquanto os subagentes trabalham. Cada agente aparece com um mascote em pixel art, inspirado no mascote do Claude, vestido conforme o que ele está fazendo naquele momento.

## Instalação

```
/plugin install custom-progress --marketplace caiofdev/claude-mods
```

## O que aparece

**Barra acima do prompt:** fica oculta até o orquestrador reportar progresso ou um subagente começar. Mostra:

- uma trilha laranja que se enche até o progresso, com faíscas na ponta e o rótulo "Tarefas 1/4";
- a porcentagem;
- o mascote de quem está trabalhando;
- `×N`, o tamanho da equipe, que abre e fecha o painel;
- `✕`, que esconde a barra até o próximo progresso.

A barra se esconde sozinha 15 segundos depois que o fluxo chega a 100% sem nenhum agente rodando.

**Painel de agentes:**

- **Topo:** o título do fluxo e três cartões, com custo, tokens e tempo.
- **Em execução · N:** cada agente com mascote, título, nível colorido (leve, médio, cuidadoso ou pesado, vindo do esforço), modelo e atividade. A barra mostra os passos que o agente reportou, ou o preenchimento da janela de contexto, e ao lado ficam `ctx % · tokens · ≈$ · tempo`.
- **Concluídos · N:** a seção pode ser recolhida.
- **Planejados · N:** agentes ainda não iniciados, com nível, modelo, esforço e dependências ("após 1, 2, 3").
- **Recolher:** passa para uma visão compacta.

**Mascotes por atividade:**

| Atividade | Quando | Chapéu |
|---|---|---|
| Escritor | Write/Edit em `.md`, `.txt`, README… | boina roxa e pena |
| Dev | Write/Edit em código | boné verde |
| Terminal | Bash, PowerShell | gorro escuro |
| Detetive | Read, Grep, Glob | chapéu marrom |
| Web | WebFetch, WebSearch, navegador | boné azul com antena |
| Gerente | Agent, SendMessage | quepe branco |
| Planejador | listas de tarefas, plano | capacete amarelo |
| Pensando | 8 s sem nenhuma ferramenta | sem chapéu, com bolhas |
| Concluído | fim da execução | chapéu de festa |

No app desktop os mascotes são SVG animados. No terminal, são desenhados com blocos coloridos.

## Abrir o painel sem comando

- **Rodapé do prompt:** o botão `● Agentes` fica à direita, depois dos modos do Claude Code, e está sempre visível. Com agentes rodando, ele fica laranja e mostra `×N`. Um clique abre ou fecha o painel.
- **Clique direito (app desktop):** o menu da conversa ganha a linha "Abrir painel de agentes" ("Fechar…" quando já está aberto), com o tamanho da equipe e as tarefas embaixo.

## Comandos

- `/agents-info`: abre ou fecha o painel.
- `/agents-info open`: abre o painel e coloca o foco nele.
- `/agents-info mascotes`: mostra a galeria com todos os mascotes.
- `/agents-info limpar`: apaga o fluxo atual e esconde a barra.

## Ferramentas para o modelo

O mod registra duas ferramentas, que já ficam na lista do modelo desde o início, sem ToolSearch:

| Ferramenta | Quem pode usar | Parâmetros |
|---|---|---|
| `mcp__custom-progress__progress` | só a sessão principal; uma chamada vinda de um subagente é recusada | `title`, `phase`, `accepted`, `planned`, `plannedAgents?` (`[{ role, title?, model?, effort?, note?, after? }]`) |
| `mcp__custom-progress__step` | só os subagentes | `done`, `total`, `note` |

Quando um subagente começa, o mod acrescenta ao fim do prompt dele um lembrete para reportar os passos com `step`.

## Opções

No `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "custom-progress": {
      "options": { "language": "auto", "autoOpen": "filtered", "animations": "auto" }
    }
  }
}
```

- **`language`:** `auto`, `en`, `pt` ou `es`. No modo `auto`, o mod usa a configuração `language` do Claude Code. Sem ela, tenta `LC_ALL`, `LANG` e afins e, no Windows, a cultura do sistema. Se nada funcionar, usa inglês.
- **`autoOpen`:**
  - `filtered` abre o painel quando um plano é reportado ou um agente planejado começa. Para de abrir sozinho depois que você fecha o painel manualmente.
  - `any` abre o painel uma vez por sessão, quando qualquer subagente começa.
- **`animations`:** `auto` segue o `prefersReducedMotion` do Claude Code; `on` e `off` forçam as animações.

## Custos

O custo mostrado é uma **estimativa local**: a contagem de tokens multiplicada pela tabela `PRICES` em `hooks/prices.ts`, com toda escrita de cache cobrada na taxa de 1 hora. Quando um modelo não está na tabela, o mod usa a estimativa do próprio Claude Code. Não é uma fatura.

## Desenvolvimento

```
claude plugin validate mods/custom-progress
claude plugin test mods/custom-progress
```
