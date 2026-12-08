# Decisions log

One dated line per decision that changes behaviour or scope: what was chosen, why, and what it was chosen over. Add it in the same commit as the code. Newest at the bottom.

- 2026-12-09 (chore): Repo base set up with one shared `AGENTS.md` for Codex and Claude Code (`CLAUDE.md` imports it), work straight on `main`, Paradev workspaces push with `git push origin HEAD:main`. Chosen over separate rule files per agent, which drift apart.
- 2026-12-09 (chore): No AI co-author trailers on commits or PRs, enforced by agent settings plus `.githooks/commit-msg` and `.githooks/pre-push`. Chosen over settings alone, because agents can still write a trailer into the message by hand.
