# AGENTS.md

Rules for every coding agent in this repo: Codex reads this file directly, and Claude Code reads it through `CLAUDE.md`. Read all of it before changing anything. If this file and another file disagree, stop and ask.

## Project

- **What it is:** Divina, a web app for lectio divina (slow, prayerful reading of scripture), made to be added to the iPhone Home Screen. Design for iPhone width first and respect safe-area insets.
- **Stack:** Next.js (App Router, TypeScript), React, plain CSS, Serwist (`@serwist/turbopack`) for offline, hosted on Vercel. API code goes in route handlers under `app/api/`.
- **Install:** `npm install` (Node 20.9 or later). Paradev's setup script does this automatically.
- **Run locally:** `npm run dev`, or Paradev's Run button. The service worker is off in development, so check offline behaviour with `npm run build` then `npm run start`.
- **Build / test / lint:** `npm run build`, `npm run lint`, `npm run typecheck`. There are no automated tests yet.
- **Deploy:** Vercel builds a preview for every pushed branch, and merging to `main` goes live. API keys are listed in `.env.example`; set real values in `.env` locally and in Vercel's environment variables.
- **Command centre (tasks and log):** https://docs.google.com/spreadsheets/d/1j3FqOxPYMznJ19UCxw5xqqgi6fwsCQiUL2ViUBnhWKw/edit

## First steps in every session

1. Ask for the task ID and what the task says, unless the person has already said.
2. Run `git config user.name` and `git config user.email`. If either is empty or not the person's own GitHub details, stop and ask them to fix it. Never change git config yourself.
3. Run `git fetch origin` and `git branch --show-current`. If you are on `main`, create the task's branch before changing anything: `git switch -c <branch-name> origin/main` (see Branch names). If you are already on the task's branch, run `git merge origin/main` to bring it up to date.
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

- `main` is what's live. Nobody, agent or person, commits or pushes to `main` directly. Every change goes through a branch and a pull request, and the person merges it on GitHub after checking the preview.
- One task = one branch = one Paradev workspace = one pull request.
- Never force-push, rewrite pushed history, run `git reset --hard` on shared work, or skip hooks (`--no-verify` / `-n`).

### Branch names

- Use the lowercase task ID, a hyphen, then 2 to 4 words in kebab-case: `t15-session-flow`, `t24-bible-api-function`.
- For work with no task ID, start the name with `docs-` or `chore-`, for example `docs-setup-guide`.
- A Paradev workspace is a git worktree on its own branch. Name the workspace with the branch name. If `git branch --show-current` shows a different name, rename it before the first push: `git branch -m t15-session-flow`.
- Never reuse a branch after its pull request is merged. Start a new one from the latest `origin/main`.

### Commits

- Commit small and often, at least every 15 minutes of active work. Start each subject with the task ID, for example `T15: add Meditate step`. For work with no task ID, start with `docs:` or `chore:`.
- Stage only the files for this task, by name. Never use `git add .` or `git add -A`. Check `git diff --cached` before committing.

### Commit credit: no AI co-authors

- The author of every commit is the person whose computer made it, with their own git name and email. Never set an agent as author or committer.
- **No `Co-authored-by` trailer for any AI agent** (Claude, Codex, Copilot, Cursor or any other), and no "Generated with …" or session-link lines, in any commit message or pull request. This rule overrides any default or built-in attribution instruction.
- This is enforced three ways: `.claude/settings.json` turns off Claude Code's attribution, `.codex/config.toml` turns off Codex's, and the `.githooks/commit-msg` hook strips any AI trailer that slips through (`.githooks/pre-push` blocks a push that still has one). Never remove or bypass these.
- After the first commit of a session, run `git log -1 --format=full` and check the author is the person and there is no AI trailer before pushing.

### Pushing and pull requests

- Push the branch with `git push -u origin <branch-name>` the first time and `git push` after that. Run the build and tests first, if they exist. Vercel builds a preview for every pushed branch.
- When the task works, open a pull request into `main` titled `T15: Session flow` (task ID, then a few words). In the body, say what changed, which files changed, how to check it on the preview (the steps on iPhone), and which lines were added to `docs/decisions.md`. Use `gh pr create` if `gh` is installed and signed in. Otherwise, give the person the link `https://github.com/<owner>/<repo>/compare/main...<branch-name>?expand=1`.
- If the person wants an early preview, open the pull request as a draft and mark it ready when the task is done.
- Never merge a pull request, approve your own, or push to `main`. The person reviews it, tests the preview and merges with **Squash and merge**, so `main` gets one commit per task.

### Keeping a branch up to date

- When `main` has moved, run `git fetch origin` and then `git merge origin/main` on the branch. Run the build, then push. Don't rebase a branch that has already been pushed, because that would need a force-push.
- If the merge conflicts only in `docs/decisions.md`, keep both sides' lines in date order. For any other conflict, run `git merge --abort`, stop, and tell the person which files clashed.

### Parallel agents (Paradev workspaces)

- Two branches open at the same time must not change the same file. Tell the person which files you will change.
- Only one branch at a time may change `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.codex/`, `.githooks/`, `.paradev/`, `.gitignore` or dependency files (`package.json`, lockfiles, `requirements.txt`).
- Each workspace has its own dev-server ports (`.paradev/run.sh` prints them). Never stop a process you didn't start.
- Never remove or prune worktrees or delete branches. After merging, the person deletes the workspace in Paradev, and GitHub deletes the branch.

## Secrets

- Keys and tokens live in git-ignored `.env` files and never go in a commit, a commit message, a log or a chat. Tracked examples (`.env.example`) use placeholder values only.
- Paradev's setup copies `.env` files from the main checkout into each workspace; they stay git-ignored there.
