# Post-quantum envelope support

## Status

The repository now contains a server-only envelope primitive using Node.js native ML-KEM-768, HKDF-SHA-256, and AES-256-GCM authenticated encryption. It adds no third-party cryptography dependency and has no silent classical fallback.

Node.js 24.7.0 introduced ML-KEM support in WebCrypto and the Node crypto API. The CI and protected Vercel deployment workflows use Node.js 24. NIST standardized ML-KEM in FIPS 203 and published key-encapsulation guidance in SP 800-227:
- https://csrc.nist.gov/pubs/fips/203/final
- https://csrc.nist.gov/pubs/sp/800/227/final
- https://nodejs.org/download/release/v24.22.0/docs/api/webcrypto.html
- https://nodejs.org/download/release/v24.22.2/docs/api/crypto.html

## Envelope design

- Encapsulates a shared secret with ML-KEM-768.
- Derives a one-use AES-256-GCM key using HKDF-SHA-256 and a fresh random salt.
- Uses a fresh 96-bit GCM nonce and 128-bit authentication tag.
- Authenticates the version, algorithm identifiers, and caller-supplied purpose/context as associated data.
- Rejects unknown versions, unsupported algorithms, malformed fields, context mismatch, and tampered ciphertext.
- Zeroes derived key and shared-secret buffers after use.

## Key custody and activation boundary

The helper accepts Node.js KeyObjects. Long-lived production private keys must be held by an approved KMS/HSM or secret manager and supplied by a separately reviewed provider adapter. The helper does not write private keys to Supabase, files, or environment variables.

This merge does not enable PQ encryption for wallet records, Pi credentials, user sessions, governance signatures, or production database fields. No production keypair is generated or persisted, and no existing data is re-encrypted. Before activating a sensitive path, add and audit key custody, rotation, recovery, access control, backup, and interoperability procedures. Run exact-production-like round-trip and failure tests. If ML-KEM is unavailable, the helper fails closed rather than downgrading.

## Required next controls

1. Select the KMS/HSM key provider and define ownership, rotation, recovery, and destruction.
2. Specify envelope versioning, key identifiers, and migration/re-encryption rules.
3. Run cross-runtime compatibility tests against the exact deployed Node/OpenSSL build.
4. Complete independent cryptographic review and any applicable compliance validation.
