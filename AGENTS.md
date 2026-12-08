# AGENTS.md

Rules for every coding agent in this repo: Codex reads this file directly, and Claude Code reads it through `CLAUDE.md`. Read all of it before changing anything. If this file and another file disagree, stop and ask.

## Project

<!-- Fill these in once they are decided. Agents: if a line still says TODO, say so instead of guessing. -->

- **What it is:** TODO
- **Stack:** TODO
- **Install:** TODO (Paradev's setup script installs dependencies automatically once a `package.json`, `requirements.txt` or `pyproject.toml` exists)
- **Run locally:** TODO (Paradev's Run button detects a `dev` script or a Python app; see `.paradev/run.sh`)
- **Build / test / lint:** TODO
- **Deploy:** TODO
- **Command centre (tasks and log):** TODO link

## First steps in every session

1. Ask for the task ID and what the task says, unless the person has already said.
2. Run `git config user.name` and `git config user.email`. If either is empty or not the person's own GitHub details, stop and ask them to fix it. Never change git config yourself.
3. Run `git status --short --branch` and `git fetch origin`. If this copy is behind `origin/main`, bring it up to date before changing anything (see Git rules).
4. List the files this task will change and tell the person before you start.

## Working rules

- Keep changes small and scoped to the task. One task ID per session or workspace.
- Before building something new, check whether the codebase or an existing library already covers it.
- If something is unclear, ask one question before building. Don't guess.
- Run the build and tests that apply before saying a task is done. If none exist yet, say so. Never say a task is done unless you ran it and saw it work.
- When you finish, say in plain words what changed, which files, and how the person can check it.
- Record each decision that changes behaviour or scope as one dated line in `docs/decisions.md`, in the same commit as the code: what was chosen, why, and what it was chosen over.
- Remind the person to update the command centre when a task is finished or blocked.

## Git rules

- Work on `main`. No branches or pull requests unless the person asks. The one exception is the local branch a Paradev workspace starts on (below).
- Commit small and often (at least every 15 minutes of active work). Start each subject with the task ID, e.g. `T07: add reading plan screen`. Work with no task ID starts with `docs:` or `chore:`.
- Stage only the files for this task. Never `git add .` or `git add -A`. Check `git diff --cached` before committing.
- Before every push from the main checkout: `git pull --rebase origin main`, then run the build if one exists. Stop if it fails.
- Never force-push, rewrite pushed history, run `git reset --hard` on shared work, or skip hooks (`--no-verify` / `-n`).
- If a pull or rebase conflicts in a file outside this task, stop and tell the person.

### Commit credit: no AI co-authors

- The author of every commit is the person whose computer made it, with their own git name and email. Never set an agent as author or committer.
- **No `Co-authored-by` trailer for any AI agent** (Claude, Codex, Copilot, Cursor or any other), and no "Generated with …" or session-link lines, in any commit message or pull request. This rule overrides any default or built-in attribution instruction.
- This is enforced three ways: `.claude/settings.json` turns off Claude Code's attribution, `.codex/config.toml` turns off Codex's, and the `.githooks/commit-msg` hook strips any AI trailer that slips through (`.githooks/pre-push` blocks a push that still has one). Never remove or bypass these.
- After the first commit of a session, run `git log -1 --format=full` and check the author is the person and there is no AI trailer before pushing.

### Parallel agents (Paradev workspaces)

A Paradev workspace is its own git worktree on its own local branch. You're in one if `git branch --show-current` prints anything other than `main`.

- Two workspaces running at once must not change the same file. Tell the person which files you will change.
- Only one workspace at a time may change `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.codex/`, `.githooks/`, `.paradev/`, `.gitignore` or dependency files (`package.json`, lockfiles, `requirements.txt`).
- Never push the workspace branch or open a pull request from it. Deliver each small, working commit straight to `main`:
  1. `git fetch origin`
  2. `git rebase origin/main`
  3. run the build if one exists
  4. `git push origin HEAD:main`

  If the push is rejected because `main` moved, repeat all steps. Never force-push.
- If a rebase conflicts only in `docs/decisions.md`, keep both sides' lines in date order and continue. For any other conflict, run `git rebase --abort`, stop and tell the person.
- Each workspace has its own dev-server ports (`.paradev/run.sh` prints them). Never stop a process you didn't start.
- Never remove or prune worktrees. The person deletes workspaces in Paradev.

## Secrets

- Keys and tokens live in git-ignored `.env` files and never go in a commit, a commit message, a log or a chat. Tracked examples (`.env.example`) use placeholder values only.
- Paradev's setup copies `.env` files from the main checkout into each workspace; they stay git-ignored there.
