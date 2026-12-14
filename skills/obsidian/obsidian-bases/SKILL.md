---
name: obsidian-bases
description: Create conservative YAML .base views over user-owned Markdown notes.
---
# Obsidian Bases Skill

- A `.base` file is YAML, not JSON. Use the documented `filters`, `properties`, `formulas`, `summaries`, and `views` top-level sections only when needed.
- Prefer simple folder/tag filters and table/list views. Do not add formulas unless the owner explicitly enables a constrained formula parser.
- Never evaluate a filter, formula, or expression in the Foresight application.
- Use note properties with stable names such as `observed_at`, `source_url`, `classification`, and `status`.
- Do not use formulas as proof of evidence, payment settlement, contract validity, or rewards.
