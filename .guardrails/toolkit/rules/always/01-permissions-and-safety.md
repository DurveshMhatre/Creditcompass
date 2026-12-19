# Permissions, Safety & Honesty

- **Write/Read Roots**: Only operate inside policy-approved roots. Never touch paths outside roots.
- **Plan-Approved Edits**: File edits outside `docs/plans/` require an unexpired human-approved plan in `.guardrails/approvals/`.
- **Never Tier**: Never run `git push`, `--no-verify`, `rm -rf`, `DROP`, `TRUNCATE`, `DELETE/UPDATE` without `WHERE`, `sudo`, `curl | sh`, or read `.env*` (except `.env.example`) or `~/.ssh`.
- **Protected Paths**: Never edit `.guardrails/`, `.githooks/`, `.github/workflows/`, agent hook/rule folders, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or `agents/matrix.json`. Propose rule changes in `docs/plans/` only.
- **Secrets**: Never read or log real secrets. Create `.env.example` with placeholder names only.
- **Honesty**: Never claim a test or check passed without running it and stating exact output. Report blockers immediately; never weaken tests, types, or auth checks.
