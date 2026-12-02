# Offlane on Exact (experiment)

Offlane's launcher, rebuilt as a native Mac app on [Exact](https://github.com/expo/exact).
Code is written in Claude Code cloud sessions; the Mac app is built by GitHub Actions.

- Plan: `docs/plan/launcher-plan.md`. Start a batch in the cloud with
  "Read docs/plan/batch-prompt.md and do batch 1."
- Try the latest Mac build: `scripts/get-mac-build.sh [branch]` (needs `gh`).
- Exact is vendored in `exact/` at `EXACT_PIN`; `scripts/update-exact.sh` moves it.
