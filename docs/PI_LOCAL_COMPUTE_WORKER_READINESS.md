# Foresight Local Compute Worker — readiness and boundaries

Status: local-only experimental package; not connected to Pi's official distributed-computing coordinator.

## Implementation

The SoloHost package in `solohost/foresight-compute-worker` provides a loopback-only worker on port 19219. It accepts a strict allowlist of deterministic jobs, validates an input digest and short deadline, caps runtime and input size, serializes execution, and returns a result plus an Ed25519-signed receipt. The private key and a bounded idempotency journal persist only inside the app's named Docker volume.

The package has no Docker socket, no host filesystem bind, no external model key, no Pi API key, no Supabase credentials, and no wallet or payment secret. It does not call the internet or invoke arbitrary code.

## What the signature proves

The signed receipt proves only that the local worker key signed the receipt payload. It does not independently prove hardware identity, resource consumption, task honesty, or a result's correctness. A coordinator or verifier must independently recompute/validate the output before treating a job as accepted.

## Connection to Pi

Pi has announced an initial distributed-computing test using volunteer Node runners and a coordinator. The public information in this repository does not establish a general-purpose third-party coordinator API or production enrollment protocol. This package therefore stays local and does not invent a Pi coordinator URL or protocol.

The worker may be connected to an official Pi pilot only after the supported interface is published or the project receives authorized access. That adapter must be separately reviewed and must preserve:
- explicit task and data consent,
- strict workload allowlists and bounded resource limits,
- independent result verification,
- replay protection and idempotency,
- worker identity/key rotation and revocation,
- signed result receipts rather than heartbeat-only rewards,
- zero payment or reward effects until independently tested and owner-approved.

## Device validation still required

Repository CI and the SoloHost package validator can verify manifest/configuration syntax and deterministic worker logic. They cannot prove Docker Model Runner, Pi Desktop hardware allocation, local network permissions, or real device lifecycle.

Install this package on a disposable Pi Desktop profile and verify:
1. the worker starts and remains available on `127.0.0.1:19219`;
2. missing/incorrect tokens are rejected;
3. all four allowed tasks return bounded results;
4. malformed, oversized, expired, unsupported, and replayed jobs are rejected;
5. receipt signatures verify using the returned public key;
6. restart preserves the worker key and receipt idempotency;
7. uninstall removes the app without affecting the separate Hermes volume;
8. the container has no Docker socket, no public port binding, and no external execution path.

Do not claim Pi distributed compute is active until an official coordinator path and an end-to-end volunteer-device dispatch/verification test are both available.
