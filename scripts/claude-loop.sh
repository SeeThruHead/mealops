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

PROMPT='You are in ~/code/mealops with a FRESH context — your memory was cleared after the last iteration. Everything you need lives in the repo: read CLAUDE.md first, then docs/DOMAIN-AUDIT.md, then run `tk ready` and `tk show` the chosen ticket (its notes carry anything previous iterations left you). Pick ONE ticket, highest priority first (CLI code-review fixes: mea-si9z url slash, mea-vvst arg validation, mea-c391 json/file ambiguity, mea-fjqn tag split, mea-njz6 effect-smol provisioning doc — then anything else open); if a ticket is already in_progress, continue it. For the CLI tickets: the app is apps/cli (bun run src/main.ts), verify with `moon run cli:check` plus a live command against the dev server on :8484. `tk start` it, implement fully per CLAUDE.md and the ticket — make illegal states unrepresentable; pure Mantine components with Storybook stories + play tests; branded types + tagged unions in domain; containers thin; verify visual claims with Playwright screenshots. Verify with typecheck + tests (unit, storybook, contract, e2e), commit clearly. BEFORE `tk close`: `tk add-note` anything a future iteration or ticket needs to know (decisions, gotchas, bridge code to remove, follow-ups — file new tk tickets for real follow-ups). Context does NOT survive to the next iteration: if it is not in a ticket note, a doc, or the code, it is lost. ONE ticket per message — when it is closed, stop and wait. If `tk ready` is empty or only stakeholder-gated tickets remain, reply "LOOP DONE" and summarize.'

loop_done() {
  # Claude replies with a bare LOOP DONE; the prompt echo quotes it ("LOOP DONE")
  tmux capture-pane -p -t "$TARGET" | grep -v '"LOOP DONE"' | grep -q "LOOP DONE"
}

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
  if loop_done; then
    log "LOOP DONE detected — exiting"
    exit 0
  fi
  log "iteration finished — clearing context"
  tmux send-keys -t "$TARGET" -l "/clear"
  sleep 1
  tmux send-keys -t "$TARGET" Enter
  sleep 3
  log "${GAP}s gap"
  sleep "$GAP"
done
