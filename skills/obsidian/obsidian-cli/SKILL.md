---
name: obsidian-cli
description: Use an already-installed local Obsidian CLI only after explicit user consent.
---
# Obsidian CLI Skill

- Do not assume the Obsidian application or CLI is installed.
- Ask for explicit user approval before any filesystem write, plugin/theme change, sync, publish, or command execution.
- Prefer read-only search/list operations. Restrict file paths to the selected PioneerVault root.
- Never pass note content as a shell fragment. Use argument arrays and strict path allowlists.
- Never install community plugins, run scripts, or start Sync/Publish as part of an import.
