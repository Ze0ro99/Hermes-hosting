# Neural 4D Engine — v2.0.20 candidate

## Scope
- Browser-only WebGL renderer; no Three.js bundle or paid rendering provider is required. The shader rotates X/Y/Z, writes clip-space depth and uses the WebGL depth buffer; two-axis pointer interaction is device-local.
- X represents source-to-analysis-to-draft progression, Y maps to the bounded heuristic risk index, Z uses a true perspective/depth-buffer coordinate, and T uses elapsed browser time. The engine reads the existing same-origin aggregate-only Pi Mainnet heartbeat endpoint; after two fresh indexed samples it estimates mean ledger-close interval from sequence/time deltas. Until then it labels Φπ timing as a proxy, never as a measured ledger frequency.
- The engine consumes the current ObservatoryTelemetry snapshot and respects sourceStatus. Unknown/unavailable feeds do not become synthetic observations.
- A hard cap of 72 render strands remains in place. A fresh owner-scoped Hermes heartbeat requests up to 2.5× density, still subject to that cap. Connected WebGL Bézier line segments and pulse points, DPR <= 1.5, 30 FPS, pause when hidden, Save-Data throttling, and reduced-motion support protect Pi Browser / low-memory devices. A local Canvas 2D fallback replaces a blank panel when WebGL or shader initialization fails.
- Phase filtering is local. Export .canvas and .md are generated locally. The draft action stores a bounded, versioned local draft for 24 hours and opens `/portals/agent-contract-studio`; the Studio presents reviewable agent/contract concepts and JSON export/clear actions. It does not register an agent, compile or deploy a contract, or write user data to Supabase.

## Evidence and safety semantics
- Filaments are visual render cues, not per-record data, causal proof, calibrated probability, or individual Pi transaction paths. A separate heartbeat badge reports indexed ledger sequence and indexer freshness; measured pulse frequency is only shown after a valid two-sample sequence/time delta.
- Hermes density enhancement follows only a recent signed heartbeat read for the authenticated Pi UID by a server route using a server-only Supabase key. The route exposes only liveness status, active-device count and last-seen time/age; it never exposes device IDs, labels, public keys or receipts. The model provider is not inferred from device pairing: SoloHost may be configured with a local or operator-selected remote provider. SoloHost sends a heartbeat every five minutes; liveness expires after an 11-minute window. No remote command channel or cloud execution is created.
- Rnext > 45% or a telemetry pairing flag surfaces a draft-only suggestion.
- Soroban specs are hash-only conceptual drafts. No signing, deployment, transaction, wallet transfer, rental settlement, or automatic defense action occurs.
- No external provider is added. Existing post-quantum envelope support remains server-only and does not silently encrypt existing records; KMS/HSM custody and cryptographic review are still prerequisites for sensitive production paths.

## Integration and verification
- Renderer uses WebGL vec3 positions, yaw/pitch rotation, clip-space depth and `DEPTH_TEST`; stage filtering is applied in the shader. Public MCP `get_4d_observatory_snapshot` exports aggregate source and Pi Mainnet ledger/indexer telemetry; personal Hermes state and browser-only heuristic indicators are excluded.
- Mounted inside the existing Command Center below the Dynamic Neural Graph.
- Tests cover source status filtering, 2.5× Hermes density with a 72-strand cap, heartbeat freshness, owner-scoped access, true depth-buffer rendering, two-axis pointer rotation, local Studio handoff, measured-versus-proxy pulse separation, indexer freshness, aggregate MCP privacy, Canvas 2D fallback and draft-only boundaries.
- Browser GPU/real Pi Browser performance must still be confirmed on a physical target device; CI is not a GPU benchmark.

## Pi Mainnet heartbeat boundary
- The renderer polls an existing-project, same-origin read-only summary every 60 seconds and when a hidden tab becomes visible.
- The endpoint returns only ledger sequence/time, indexer health and aggregate 15-minute activity counts; it does not send account identifiers or transaction samples to the visual component.
- A frequency is measured only from two fresh, healthy samples with a positive ledger-sequence delta and a bounded sample interval. Missing, stale or inconsistent samples fall back to an explicitly labelled Φπ proxy.
