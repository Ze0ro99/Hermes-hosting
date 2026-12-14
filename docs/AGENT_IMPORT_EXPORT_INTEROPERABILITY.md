# Agent and Blueprint Import / Export — Mainnet

Audit date: 2026-12-06. Product: Foresight Paths Observatory.

## Purpose

Allow Pioneers to move reviewed agent profiles and catalogue blueprint references between their own workspaces and share them in a controlled, versioned format. Import is a data/configuration operation, not permission to execute uploaded code.

## 1. Read-only agent profile bundle

Format identifier: `foresight-paths-agent`  
Schema version: `1`

A bundle contains only:
- `templateKey`: identifier of a reviewed template
- `name`: user-selected profile name
- `mission`: user-defined analysis mission

It excludes Pioneer UID, auth tokens, payment IDs, wallet addresses, API keys, private code, run history, runtime permissions, arbitrary scripts and executable tools.

### Import controls

1. The Pioneer signs in via Pi Browser.
2. Browser reads a JSON file of at most 64 KB and validates the format/schema.
3. The browser checks that the template exists in the eligible list.
4. The server re-verifies the Pioneer token via Pi Platform API `GET /v2/me` and derives the UID from the verified response.
5. Server creates the profile only if the template is currently Mainnet-enabled, prototype/demo and has no external credential dependency.
6. The new profile belongs to the importing Pioneer. It executes only through the existing read-only simulation path.

The server remains authoritative. Client validation is for usability, not the security boundary.

## 2. Agent and smart-contract catalogue reference bundle

Format identifier: `foresight-paths-catalog-reference`  
Schema version: `1`

This bundle is a reference to a catalogue record, not a copy of executable source code. It includes catalogue template UUID, key, kind and title. When a Pioneer imports it, the Edge Function:
- verifies the Pi identity and derives the UID server-side;
- checks that the catalogue UUID exists and the row remains `available_draft`;
- compares the UUID, key and kind against the stored Mainnet catalogue record;
- calls the private installation RPC to save a Pioneer-owned private draft.

The RPC creates a draft-only instance. It does not execute or compile a blueprint, deploy or call a Soroban contract, sign a transaction, transfer Pi or charge PFO.

## 3. Mainnet catalogue inventory status

The current Mainnet database contains 30,000 blueprint rows:
- 10,000 `ai_agent`
- 10,000 `smart_contract`
- 10,000 `smart_contract_agent`

All inventory rows currently have `catalog_status='available_draft'`, `testnet_enabled=false` and `mainnet_enabled=false`. These are reusable blueprint references, not 30,000 running agents, deployed contracts, or production services.

A separate, much smaller reviewed template table contains five eligible read-only Mainnet agent templates. These are the only templates currently eligible for the workbench simulation engine.

## 4. External app interoperability

Both formats are versioned JSON and can be parsed by other applications. A third-party app still needs its own import adapter, a compatible template catalogue, execution policy, identity model, runtime, audit trail and security review. Foresight Paths does not remotely install bundles into arbitrary third-party apps.

Do not execute arbitrary imported scripts or contract source. Future executable-agent and smart-contract deployment support requires separate signed-artifact formats, sandboxed runtimes, permission declarations, reproducible builds, security reviews, ownership/licensing checks, network-specific tests and explicit release approvals.

## 5. Runtime boundaries

- Agent bundles may be imported into the Foresight workbench and run as bounded read-only simulation when their template passes the server allowlist.
- Catalogue AI-agent and smart-contract blueprints remain private draft references.
- Smart-contract source/specifications require review and tests before Testnet/Mainnet deployment.
- The hosted cloud-agent runtime route remains disabled pending a trusted worker bridge, resource controls, observability and independent task attestation.
- Hermes heartbeats only update device liveness. They do not run tasks, use compute quota or earn PFO. SoloHost local workflows are not the same as a remote hosted worker.
