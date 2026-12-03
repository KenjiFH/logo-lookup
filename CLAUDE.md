@AGENTS.md

# CLAUDE.md

Everything in AGENTS.md applies. This file adds Claude Code specifics.

## How to work in this repo

- **Demo mode.** Bias toward shipping the end-to-end loop quickly. Don't over-engineer, and don't add anything listed under "Out of scope" in AGENTS.md.
- **Plan before large changes.** For anything touching more than a couple of files (new provider, search ranking changes, clipboard approach), outline the plan first and confirm.
- **Run checks before saying you're done:** `npm run typecheck`, `npm run lint`, `npm test`. Report what you ran and the result. If you couldn't run something, say so.
- **Don't invent facts about upstream services.** Check the provider's real docs or response before coding against an endpoint. For thesvg.org specifically, API access and license are unconfirmed; fetch and read before using it.
- **Clipboard behavior must be tested, not assumed.** If you can't test in a real browser or target app, say that the paste result is unverified.

## Priorities (in order)

1. The copy-to-clipboard loop works with an unmodified SVG.
2. Shorthand search (`aks` etc.) returns the right icon first.
3. It feels fast and keyboard-driven.
4. Clean enough that the MVP phase can build on it.

## Safe defaults

- Never alter icon SVG content (no recolor, crop, resize via rewriting paths, or background removal). Wrapping or display sizing in the UI via CSS is fine.
- Don't commit large icon dumps. Cache at runtime, and add `.cache/` to `.gitignore`.
- Don't add dependencies without saying why.
- Don't create files outside the structure in AGENTS.md without a reason.
- No secrets or tokens in code, logs, or commits.

## Git

- Small, focused commits with clear messages.
- Don't push, force-push, or rewrite history unless asked.

## Useful first tasks

1. Scaffold the Vite + Hono TypeScript project with the commands in AGENTS.md.
2. Add the `Provider` interface and an Iconify provider.
3. Seed `server/aliases.json` with ~50 common services and unit-test alias resolution.
4. Build the search UI with keyboard navigation and copy feedback.
5. Run the clipboard spike and record results in `docs/spike-clipboard.md`.
6. Add the Dockerfile and a Cloud Run deploy note in the README.

## Subagents

Custom subagents live in `.claude/agents/`:

| Agent | Use it for |
|---|---|
| `provider-researcher` | Verifying upstream endpoints, response shapes, and licenses before coding against them (read-only) |
| `alias-curator` | Adding and testing shorthand aliases in `server/aliases.json` |
| `clipboard-spike` | Preparing manual SVG copy/paste tests (no Figma MCP, browser automation, or sign-ins); records reported results in `docs/spike-clipboard.md` |
| `reviewer` | Independent check of a finished change against AGENTS.md (read-only) |

### When to delegate

- **Do in the main session:** interface and schema decisions (the `Provider` type, alias JSON schema, search API response shape), search ranking logic, anything where step two depends on step one, and small changes.
- **Delegate in parallel** once interfaces are agreed and the pieces touch different folders: backend (`server/`), frontend (`web/`), alias data, and Docker/deploy files.
- **Always delegate** upstream research to `provider-researcher` before depending on a provider, and a final pass to `reviewer` before calling a milestone done.

### Rules for delegating

- Brief each agent with: files it may touch, files it must not touch, the interface it must follow, and what to return.
- One writer per file. If two agents might overlap, use separate branches or git worktrees.
- Treat agent reports as claims to verify. In particular, don't accept "paste works" without evidence in `docs/spike-clipboard.md`.
- Keep it to three or four agents at a time; this is a demo.

## Keeping these files current

Update AGENTS.md when commands, structure, or decisions change. In particular, once the thesvg.org API and license are confirmed, record the result there.
