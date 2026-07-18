#!/usr/bin/env bash
# Drives the Claude Code build loop from outside the session — no /loop, no
# ScheduleWakeup credits. Sends the iteration prompt to the Claude pane, then
# WAITS until that iteration finishes before sending the next.
#
# Busy detection: while Claude Code is working, the TUI footer shows
# "esc to interrupt". We poll `tmux capture-pane` until that marker is gone.
#
# Usage (from any other terminal/pane):  ~/code/mealops/scripts/claude-loop.sh
set -euo pipefail

TARGET="${TARGET:-mealops:1.1}"  # the Claude Code pane
POLL="${POLL:-15}"               # seconds between busy checks
GAP="${GAP:-60}"                 # idle gap between iterations
SETTLE="${SETTLE:-20}"           # grace period after send before first busy check
LOG="${LOG:-/tmp/claude-loop.log}"

log() { printf '[%s] %s
' "$(date +%H:%M:%S)" "$*" | tee -a "$LOG"; }

PROMPT='You are in ~/code/mealops with a FRESH context — your memory was cleared after the last iteration. Everything you need lives in the repo: read CLAUDE.md first, then docs/DOMAIN-AUDIT.md, then run `tk ready` and `tk show` the chosen ticket (its notes carry anything previous iterations left you). Pick ONE ticket, highest priority first (mea-45uc vendor UI, then mea-flh9 event-shaped states, then mea-7ev7, then anything else open); if a ticket is already in_progress, continue it. `tk start` it, implement fully per CLAUDE.md and the ticket — make illegal states unrepresentable; pure Mantine components with Storybook stories + play tests; branded types + tagged unions in domain; containers thin; verify visual claims with Playwright screenshots. Verify with typecheck + tests (unit, storybook, contract, e2e), commit clearly. BEFORE `tk close`: `tk add-note` anything a future iteration or ticket needs to know (decisions, gotchas, bridge code to remove, follow-ups — file new tk tickets for real follow-ups). Context does NOT survive to the next iteration: if it is not in a ticket note, a doc, or the code, it is lost. ONE ticket per message — when it is closed, stop and wait. If `tk ready` is empty or only stakeholder-gated tickets remain, reply "LOOP DONE" and summarize.'

busy() {
  # footer lines only — the transcript above may quote the marker text
  tmux capture-pane -p -t "$TARGET" | tail -6 | grep -qi "esc to interrupt"
}

snapshot_footer() {
  { echo "--- footer @ $(date +%H:%M:%S) ---"; tmux capture-pane -p -t "$TARGET" | tail -6; } >> "$LOG"
}

wait_idle() {
  while busy; do
    log "still working…"
    snapshot_footer
    sleep "$POLL"
  done
}

if ! tmux has-session -t "${TARGET%%:*}" 2>/dev/null; then
  echo "tmux session '${TARGET%%:*}' not found." >&2
  exit 1
fi

log "driver start: target=$TARGET poll=${POLL}s gap=${GAP}s log=$LOG"
while true; do
  wait_idle
  log "idle — sending iteration prompt"
  tmux send-keys -t "$TARGET" -l "$PROMPT"
  sleep 1
  tmux send-keys -t "$TARGET" Enter
  sleep "$SETTLE"
  wait_idle
  log "iteration finished — clearing context"
  tmux send-keys -t "$TARGET" -l "/clear"
  sleep 1
  tmux send-keys -t "$TARGET" Enter
  sleep 3
  log "${GAP}s gap"
  sleep "$GAP"
done
