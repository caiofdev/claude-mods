# claude-mods

![Claude Mods: panels, bars, commands and hooks that change Claude Code itself](docs/images/banner.webp)

Mods for [Claude Code](https://claude.com/claude-code): changes to Claude Code's own interface and behavior, such as panels, bars, commands and hooks. Each mod lives in its own folder under `mods/`, and the repository is a marketplace from which any of them can be installed with a single line.

## Mods

| Mod | What it does |
|---|---|
| [custom-progress](mods/custom-progress) | A progress bar above the prompt and a live agents panel, with pixel-art mascots that dress up according to what each subagent is doing. |

## Installation

![Install flow: the marketplace on GitHub, installing one mod from Claude Code, a shell or the desktop app, and the mod running in Claude Code](docs/images/install.webp)

From the prompt of a Claude Code session in the terminal:

```
/plugin install custom-progress --marketplace caiofdev/claude-mods
```

Answer `y` to add the marketplace and pick the scope (user scope comes first).

From the shell:

```
claude plugin install custom-progress --marketplace caiofdev/claude-mods
```

In the desktop app, where `/plugin` doesn't run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `caiofdev/claude-mods`, and then **Add plugin**.

## Developing a new mod

![Developing a new mod: create the folder, add it to the marketplace, run it live, then validate and test](docs/images/new-mod.webp)

1. Create `mods/<name>/` with `.claude-plugin/plugin.json`, `hooks/hooks.json` and `hooks/register.tsx`.
2. Add the mod to `.claude-plugin/marketplace.json`, with `"source": "./mods/<name>"`.
3. Run the session with the mod's folder so it reloads on every change:

   ```
   claude --plugin-dir mods/<name>
   ```

4. Before submitting:

   ```
   claude plugin validate mods/<name>
   claude plugin test mods/<name>
   ```
