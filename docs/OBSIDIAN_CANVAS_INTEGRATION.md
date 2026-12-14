# Obsidian Canvas integration

## Purpose

The Command Center exports the currently available Foresight Paths observations as a local JSON Canvas document. The export is intended for analysis, traceability, and human review. It does not execute agents, submit transactions, deploy contracts, or modify the Pi payment ledger.

## Interactive neural graph

The Observatory view uses \`@xyflow/react\` for the live source graph. Source nodes and the analysis core are driven by the same telemetry object used by the exported Canvas; no source counts are fabricated.

- Drag a node to rearrange the graph.
- Pan the canvas and zoom with the mouse wheel, trackpad, pinch, or controls.
- Use the minimap to navigate the graph.
- Graph connections are read-only; the UI does not allow users to invent source relationships.
- The graph retains the user's node positions while refreshed telemetry updates labels and metrics.
- React Flow attribution remains visible.

The graph is a visualization and review surface. It is not a workflow runner and does not authorize agent execution, contract signing, payments, transfers, or rewards.

## Export

1. Open the Observatory or the Command Center portal while online so the page can load the current read-only observations.
2. Select an event on the Observatory map when you want the map selection included in the graph.
3. Choose **Export .canvas**. The browser downloads \`foresight-paths-command-center.canvas\`.
4. Copy the file into an Obsidian vault and open it with Obsidian Canvas.

The export is generated in the browser from the records already available to the page. Once downloaded, the Canvas file can be opened and inspected offline. A fresh source refresh still requires the existing application feeds.

## JSON Canvas 1.0

The document contains a \`nodes\` array and an \`edges\` array. Each exported node is a text node with \`id\`, \`type\`, \`text\`, \`x\`, \`y\`, \`width\`, \`height\`, and \`color\`. Each edge contains \`id\`, \`fromNode\`, \`fromSide\`, \`toNode\`, and \`toSide\`.

Node text is Markdown. The export contains no JavaScript, executable payload, access token, Pioneer identifier, private payment record, database credential, or server secret.

## Client-side indicators

The mapper derives the following exploratory indicators from the current source counts and evidence inputs:

- \`Hπ\`: normalized Shannon entropy, \`-Σ(pᵢ ln pᵢ) / ln(8)\`, bounded to \`[0,1]\`.
- \`Rnext\`: \`0.40 × normalized disinformation input peak + 0.35 × disputed-evidence ratio + 0.25 × recent-signal density\`, bounded to \`[0,1]\`.
- \`Φπ\`: \`π × (1 - (0.5 × source coherence + 0.5 × recent-signal density))\`, bounded to \`[0,π]\`, where source coherence is \`1 - Hπ\`.

These are deterministic, reproducible heuristics. They are not calibrated probabilities, financial advice, a Pi Network metric, proof of causation, or a measured incident likelihood. Inputs that are unavailable are not replaced with fabricated counts.

## Pi and local Hermes boundaries

Pi membership is shown only after the existing same-origin subscription-status endpoint confirms an authenticated Pioneer session. The page does not trigger Pi authentication automatically, start a payment, or display private Pioneer identifiers.

Hermes pairing and PFO balances are not inferred from browser presence or catalog entries. Until a trusted local pairing/status contract exists, the UI reports Hermes as not paired and keeps PFO balance unavailable. Do not treat an export as a compute receipt or a reward claim.

The Canvas is an observation artifact for local Hermes/SoloHost workflows. A human must inspect and approve any proposed follow-up. No exported node or edge authorizes agent execution, contract compilation/signing/deployment, transfers, marketplace settlement, or PFO rewards.

## Source coverage

The current live global-sense endpoint returns USGS and NASA EONET observations. Other source counters are populated only when the current read-only records are explicitly attributed to the corresponding provider. A registered source with no returned records is not treated as a live alert feed. Unknown or unavailable sources are labelled as such.

## Reproducibility

The same input telemetry produces the same node text, coordinates, node colors, and edge references. The download timestamp is intentionally not inserted into node IDs, keeping graph identity stable for identical inputs.
