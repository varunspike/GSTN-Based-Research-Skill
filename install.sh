#!/usr/bin/env bash
# Installs the sales-research skill for one agent harness.
# Usage: ./install.sh <claude|codex|hermes|openclaw|pi|dsh|agents|PATH>
set -euo pipefail
case "${1:-}" in
  claude)   dest="$HOME/.claude/skills" ;;
  codex)    dest="$HOME/.codex/skills" ;;
  hermes)   dest="$HOME/.hermes/skills" ;;
  openclaw) dest="$HOME/.openclaw/workspace/skills" ;;
  pi)       dest="$HOME/.pi/agent/skills" ;;
  dsh)      dest="$HOME/.dsh/skills" ;;
  agents)   dest="$HOME/.agents/skills" ;;
  "")       echo "Usage: $0 <claude|codex|hermes|openclaw|pi|dsh|agents|PATH>"; exit 1 ;;
  *)        dest="$1" ;;
esac
src="$(cd "$(dirname "$0")" && pwd)/skills/sales-research"
mkdir -p "$dest"
rm -rf "$dest/sales-research"
cp -R "$src" "$dest/sales-research"
echo "Installed to $dest/sales-research. Start a new session so the agent loads it."
command -v node >/dev/null || echo "Note: install Node.js 18+ for the report builder."
