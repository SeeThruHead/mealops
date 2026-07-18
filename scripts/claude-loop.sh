#!/usr/bin/env bash
# Drives the Claude Code build loop from outside the session — no /loop, no
# ScheduleWakeup credits. Types the loop prompt into a tmux pane every N secs.
#
# Setup:
#   1. Start Claude Code inside tmux:   tmux new -s mealops   (then run: claude)
#   2. In another terminal:             ./scripts/claude-loop.sh
#
# The prompt lands as a normal user message; if Claude is mid-iteration it
# arrives as mid-turn input and gets folded in, same as typing it yourself.
set -euo pipefail

TARGET="${TARGET:-mealops}"      # tmux session (or session:window.pane)
INTERVAL="${INTERVAL:-300}"      # seconds between iterations

PROMPT='In ~/code/mealops: run `tk ready`, pick ONE ticket, highest priority first (mea-45uc vendor UI, then mea-flh9 event-shaped states, then mea-7ev7, then anything else open). If a ticket is already in_progress, continue it instead of starting another. `tk start` it, implement fully per CLAUDE.md, docs/DOMAIN-AUDIT.md and ticket notes — make illegal states unrepresentable; pure Mantine components with Storybook stories + play tests; branded types + tagged unions in domain; containers thin; verify visual claims with Playwright screenshots. Verify with typecheck + tests (unit, storybook, contract, and e2e), commit clearly, `tk close`. ONE ticket per message — when it is closed, stop and wait for the next message. If `tk ready` is empty or only stakeholder-gated tickets remain, reply "LOOP DONE" and summarize.'

if ! tmux has-session -t "$TARGET" 2>/dev/null; then
  echo "tmux session '$TARGET' not found. Start it with: tmux new -s $TARGET  (then run claude inside)" >&2
  exit 1
fi

echo "Driving '$TARGET' every ${INTERVAL}s. Ctrl-C to stop."
while true; do
  printf '[%s] sending iteration prompt\n' "$(date +%H:%M:%S)"
  tmux send-keys -t "$TARGET" -l "$PROMPT"
  sleep 1
  tmux send-keys -t "$TARGET" Enter
  sleep "$INTERVAL"
done
