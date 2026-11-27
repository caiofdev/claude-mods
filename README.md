# claude-mods

Mods para o [Claude Code](https://claude.com/claude-code): mudanças na interface e no comportamento do próprio Claude Code, como painéis, barras, comandos e hooks. Cada mod fica numa pasta em `mods/`, e o repositório é um marketplace de onde qualquer um deles se instala com uma linha.

## Mods

| Mod | O que faz |
|---|---|
| [custom-progress](mods/custom-progress) | Barra de progresso acima do prompt e painel de agentes ao vivo, com mascotes em pixel art que se vestem conforme o que cada subagente está fazendo. |

## Instalação

No prompt de uma sessão do Claude Code no terminal:

```
/plugin install custom-progress --marketplace caiofdev/claude-mods
```

Responda `y` para adicionar o marketplace e escolha o escopo (o de usuário vem primeiro).

Pelo shell:

```
claude plugin install custom-progress --marketplace caiofdev/claude-mods
```

No app desktop, onde `/plugin` não roda: clique em **+** ao lado da caixa do prompt, depois em **Plugins**, **Add marketplace** com `caiofdev/claude-mods`, e então **Add plugin**.

## Desenvolvendo um mod novo

1. Crie `mods/<nome>/` com `.claude-plugin/plugin.json`, `hooks/hooks.json` e `hooks/register.tsx`.
2. Acrescente o mod em `.claude-plugin/marketplace.json`, com `"source": "./mods/<nome>"`.
3. Rode a sessão com a pasta do mod para ele recarregar a cada mudança:

   ```
   claude --plugin-dir mods/<nome>
   ```

4. Antes de enviar:

   ```
   claude plugin validate mods/<nome>
   claude plugin test mods/<nome>
   ```
