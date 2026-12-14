# Foresight Local Compute Worker — SoloHost

Status: local-only experimental worker package.

This SoloHost package runs a small deterministic compute worker on the Pioneer-owned Pi Desktop device. It is deliberately separate from Hermes pairing and heartbeat.

## What it does

- Listens only through the host loopback mapping `127.0.0.1:19219`.
- Requires a local bearer token of at least 32 characters for capabilities and job submissions.
- Accepts four bounded deterministic job types: `sha256`, `geo.distance_km`, `numeric.sort`, and `matrix.multiply`.
- Checks job ID, input digest, issue time, deadline, input size, and maximum runtime.
- Executes one job at a time.
- Returns the result and an Ed25519-signed receipt. The key is generated on first start and persisted in the named volume.
- Retains a bounded local receipt index for idempotency. Reusing a job ID with different input is rejected.

## Install

1. Open Pi Desktop and SoloHost.
2. Create a new app named **Foresight Local Compute Worker**.
3. Paste `docker-compose.yml` into the Compose field.
4. Paste `config_options.yml` into the configuration field.
5. Set a new random local worker token (32+ characters). Do not reuse any Pi, Supabase, Gemini, wallet, or account secret.
6. Install the app.

The named volume `foresight_worker_state` stores the local Ed25519 key and bounded receipt history. The container has a read-only root filesystem, no added Linux capabilities, no Docker socket, a memory/CPU limit, and a loopback-only host port.

## Local checks

Health is available without credentials and exposes no secrets:

```sh
curl http://127.0.0.1:19219/health
```

Capabilities require the local token:

```sh
curl -H "Authorization: Bearer $FORESIGHT_WORKER_TOKEN" \
  http://127.0.0.1:19219/v1/capabilities
```

A job manifest must include a SHA-256 digest of the exact compact JSON representation of `input`. For example, for the input `{"value":"hello Pi"}`, calculate the digest with:

```sh
printf '%s' '{"value":"hello Pi"}' | sha256sum
```

Then submit a manifest to `POST /v1/jobs` with the matching `inputSha256`, a unique `jobId`, current UTC `issuedAtUtc`, a deadline no more than five minutes ahead, and `maxRuntimeMs` no greater than 2000. The API returns `result`, `receipt`, `signature`, and `publicKeySpkiBase64`. The public key can verify the Ed25519 signature over the exact JSON serialization of the receipt.

## Trust boundary

A local signed receipt proves that the holder of this worker's local private key signed the reported receipt. It is **not** a Pi-network attestation, independent proof of work, proof of honest hardware measurements, or proof of useful distributed computation.

This package does not:
- Contact an official Pi coordinator or undocumented Pi endpoint.
- Enroll or pair a device with the Pi distributed-computing pilot.
- Run arbitrary shell, scripts, downloaded code, or arbitrary network tasks.
- Process private user data, signing material, wallet actions, or payment operations.
- Emit PFO, Pi, subscription, or other rewards.
- Claim that heartbeat or local uptime proves compute work.

A future official-coordinator adapter must be a separate reviewed change, using only Pi-published/authorized interfaces, explicit Pioneer opt-in, job manifests, independent result validation, and audited receipts. Until that happens, this is a local compute prototype only.
