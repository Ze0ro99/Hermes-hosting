# JSON Canvas 1.0 Usage

The implementation follows the official JSON Canvas 1.0 top-level `nodes` and `edges` arrays and generic node geometry. Supported node types are `text`, `file`, `link`, and `group`. The project validator rejects unknown node types, duplicate IDs, dangling edges, unsafe URL protocols, path traversal, invalid dimensions, and oversized payloads.

## Evidence canvas
`buildEvidenceCanvas(records)` accepts 1–30 source-attributed events. A text node stores a sanitized title, summary, observed time, source name and evidence class. A link node stores a normalized HTTP(S) source URL. A directed edge connects each note to its source. The builder does not invent missing sources or coordinates.

## Workflow canvas
`buildWorkflowCanvas(steps)` accepts 2–30 titled draft steps and joins them with directed edges. It is a visualization, not a workflow engine. No node is executable.

## Import/export
- Parse at most 1 MiB of JSON.
- Validate IDs, geometry, node types, source URLs and edge references.
- Use relative vault paths only; reject traversal and backslash paths.
- Preserve user-supplied source URLs but reject non-HTTP(S) protocols and embedded credentials.
- Never execute text, HTML, JavaScript, shell blocks, formulas, or embedded code.
