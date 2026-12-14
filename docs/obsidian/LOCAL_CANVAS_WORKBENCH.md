# Local Obsidian Canvas Workbench

Route: `/obsidian-canvas`

## Current capability

- Import local `.canvas` or JSON files through the browser file picker (1 MiB limit).
- Validate root arrays, unique node and edge IDs, allowed node types, integer geometry, safe HTTP(S) links, relative vault file paths, and edge references.
- Render a schematic node-card view and a separate edge list.
- Export the currently loaded document as a local `.canvas` download.
- Load a small sample Canvas for first-use testing.

## Security / non-goals

All file reading and parsing happen in the browser tab. No Canvas data is uploaded to the app API, Supabase, Vercel, or an agent. Links are rendered with `noopener noreferrer`. Imported Canvas data is untrusted and is never interpreted as executable instructions.

This is not a full Obsidian-compatible spatial editor: the preview uses cards rather than a coordinate-accurate drag canvas, and does not yet implement groups, attachments, embedded file content, vault syncing, clipping, Bases evaluation, plugin APIs, or Canvas-to-agent/contract actions. Those require separate phases and review.
