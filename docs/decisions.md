# Decisions log

One dated line per decision that changes behaviour or scope: what was chosen, why, and what it was chosen over. Add it in the same commit as the code. Newest at the bottom.

- 2026-12-09 (chore): Repo base set up with one shared `AGENTS.md` for Codex and Claude Code (`CLAUDE.md` imports it), work straight on `main`, Paradev workspaces push with `git push origin HEAD:main`. Chosen over separate rule files per agent, which drift apart.
- 2026-12-09 (chore): No AI co-author trailers on commits or PRs, enforced by agent settings plus `.githooks/commit-msg` and `.githooks/pre-push`. Chosen over settings alone, because agents can still write a trailer into the message by hand.
- 2026-12-09 (chore): Switched from committing straight to `main` to one branch and one pull request per task, named like `t15-session-flow`, merged by the owner with Squash and merge after checking the Vercel preview. Branches are updated by merging `origin/main`, not rebasing, so no force-push is needed. Chosen over push-to-main because the app has many components and every push to `main` goes live. Replaces the push-to-main line above.
- 2026-12-09 (T12): Stack is Next.js (App Router, TypeScript) with plain CSS, hosted on Vercel, installed with npm, built as an iPhone Home Screen web app with API code in route handlers under `app/api/`. Set by task T12; chosen over a native iOS app so there is one web codebase and no App Store step.
- 2026-12-09 (T12): Offline uses `@serwist/turbopack`, which precaches the app shell at `/` and serves it from cache, so a new deploy shows from the launch after it downloads. Chosen over `@serwist/next`, which needs a webpack build, and over a separate `/~offline` page, because the app itself should open offline.
- 2026-12-09 (T12): The app does not reload itself when the connection returns (Serwist's default does), so a session is not interrupted. Chosen over the default.
- 2026-12-09 (T12): The one font is the system serif (New York on iPhone). Chosen over a downloaded web font, which adds files to load and cache.
- 2026-12-09 (T12): Next.js's automatic edits to `AGENTS.md` are turned off in `next.config.ts`, so only people and tasks change the rules. Chosen over the default managed blocks.
