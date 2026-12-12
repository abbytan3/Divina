# Setup

Do this once per computer, then once per clone.

## 1. Git identity (once per computer)

```bash
git config --global user.name "Your GitHub name"
git config --global user.email "your-verified-email@example.com"   # verified at github.com → Settings → Emails
```

Every commit is authored by you under these details. No AI agent is ever listed as author or co-author.

## 2. Turn off AI co-author lines (once per computer)

The repo already does this for itself, but set it globally too so nothing slips in:

- **Claude Code:** add to `~/.claude/settings.json`
  ```json
  { "attribution": { "commit": "", "pr": "", "sessionUrl": false } }
  ```
- **Codex:** add to `~/.codex/config.toml` (Codex only loads the repo's `.codex/config.toml` for trusted projects)
  ```toml
  commit_attribution = ""
  ```

## 3. Clone and turn on the hooks (once per clone)

```bash
git clone <repo-url>
cd <repo>
git config core.hooksPath .githooks
```

The hooks strip AI co-author trailers from commit messages and block a push that still has one. Paradev's setup script turns them on for you, but the main checkout needs this one command.

## 4. Paradev

1. Add the repo folder as a project in Paradev.
2. Create one workspace per task, named like the branch (t15-session-flow). `.paradev/setup.sh` runs by itself.
3. In the workspace, start Claude Code (`claude`) or Codex (`codex`) and give it the task ID. Both read `AGENTS.md`.
4. The Run button starts the dev server on this workspace's own ports. Personal overrides go in `.paradev/config.local.json` (git-ignored).

## 5. GitHub settings (once per repo)

- Settings → General → Pull Requests: allow squash merging only, and tick "Automatically delete head branches".
- Settings → Rules → Rulesets → New branch ruleset, targeting the default branch: "Restrict deletions", "Block force pushes", and "Require a pull request before merging" with 0 required approvals, because a solo owner can't approve their own PR.

## Check

| Check | Command | Good result |
|---|---|---|
| Identity | `git config user.name` / `git config user.email` | Yours |
| Hooks | `git config core.hooksPath` | `.githooks` |
| Last commit | `git log -1 --format=full` | You as author, no `Co-authored-by` for an AI |

## If something goes wrong

- **A hook didn't run:** check `git config core.hooksPath` and that `.githooks/*` are executable (`chmod +x .githooks/*`).
- **Codex can't commit inside a Paradev workspace:** a worktree's git data sits in the main checkout's `.git/`, which can be outside Codex's sandbox. Approve the git command when Codex asks.

## Swapping in the final logo

1. Replace `public/logo-source.png` with the new square PNG (1024x1024 is best; at least 512x512, with its own background).
2. Run `sh scripts/make-icons.sh` (macOS) and commit the changed files in `public/icons/`.
3. If the background colour differs, change `PAD_COLOR` at the top of the script.

The logo shown in the app (`app/ui/logo.tsx`), the manifest icons and the Home Screen icon all use those generated files.
