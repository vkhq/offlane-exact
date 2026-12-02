# Prompt for a cloud batch

Start a session on this repo with:

> Read docs/plan/batch-prompt.md and do batch N.

## What to do (for the session)

1. Read `CLAUDE.md`, then `docs/plan/launcher-plan.md`. Wait for `.bootstrap/done`
   as `CLAUDE.md` says. Read the batch's steps and the reference code they name.
2. Do the batch's steps in order. For each step: build it, write or extend its
   tests, and run `contract build` and `test web`. Commit it. (macOS only: nothing
   for Linux or Windows.)
3. When the batch's steps are done, push and run the Mac build:
   `gh workflow run mac.yml --ref <your branch> -f tests=true`. Wait for it. Check its status
   every 5–10 minutes, not in a tight loop. A first build takes 30–60 minutes.
   If it fails, read `gh run view <id> --log-failed`, fix, push and run it again.
   Stop after three failed rounds and write down what is left.
4. Update `docs/plan/launcher-plan.md`: tick the steps, add "Exact findings" and
   "Owner checks". Commit, with the last commit "Launcher: batch done", and push.
5. End with a short report covering what works, what was verified where (web
   test bench, Mac CI), the Mac run's URL, and what the owner should check.
