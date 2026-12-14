# Cross-Repository API, Data and Event Contracts

## 1. Identity contract

- Primary user identifier: verified Pi UID (`pi_uid`) returned by the server-side Pi Platform API verification flow.
- Never trust a browser-supplied UID, username or wallet address as identity evidence.
- Specialist services accept a short-lived server-issued user context or signed internal assertion from the platform host. They do not accept arbitrary client-supplied identity claims.
- Only the platform host verifies Pi access tokens and owns session-cookie creation/rotation.
- Each service sees only the minimum fields required for its task. Do not copy profile email/phone or Pi credentials into domain schemas.

## 2. Network and environment contract

Required deployment variables (names are illustrative and must be mapped to the host's actual environment configuration):

```text
APP_ENV=development|testnet|mainnet
PI_NETWORK=testnet|mainnet
PI_APP_ID=<environment-specific registered app>
PLATFORM_API_BASE_URL=<environment-specific host>
SUPABASE_URL=<environment-specific project>
SUPABASE_ANON_KEY=<public client key only, when required>
SUPABASE_SERVICE_ROLE_KEY=<server-side secret only>
```

- Fail closed if `APP_ENV` and `PI_NETWORK` disagree.
- Mainnet secrets are not reused in Testnet, and vice versa.
- Never place service-role or Pi Server API keys in browser bundles, public CI logs, or client-readable configuration.
- Testnet and Mainnet have separate Pi app registrations because the selected network is fixed on registration.

## 3. Pi payment contract

All portals invoke the platform payment gateway; they do not settle Pi payments independently.

1. Portal requests a server-generated product/checkout quote with a product key, amount, network and idempotency key.
2. The host verifies the product is allowed in that network and the current user is authenticated.
3. Pi SDK starts the Pioneer-authorized U2A flow.
4. Host backend validates the Pi payment record, UID, direction, network, amount, memo/metadata and destination before approval.
5. Host backend performs completion and reads the payment back from Pi's Platform API.
6. The entitlement/ledger transaction is committed only after server-confirmed completion.
7. Retries are idempotent; incomplete or failed payments never grant an entitlement.
8. Cancellation/refund/reconciliation is recorded through compensating audit entries.

A specialist service must never:
- mark a Pi payment complete based on a frontend callback alone;
- grant access because a client says a payment succeeded;
- store Pi Server API keys or signing seeds;
- change an existing receipt/entitlement, payment amount or wallet address during repository extraction.

## 4. Entitlement contract

The platform returns an authenticated, user-scoped entitlement response:

```json
{
  "subject": "verified-pi-uid",
  "product": "premium|chat_translation|other-versioned-product",
  "status": "active|expired|revoked|pending",
  "starts_at": "ISO-8601",
  "expires_at": "ISO-8601",
  "source": "verified-pi-u2a",
  "policy_version": "semver-or-policy-id"
}
```

This is a contract example, not a real user record. Services cache it only briefly and re-check at the point of a protected action. Existing Premium and subscription entitlements remain untouched.

For the requested chat translation product, the proposed quote is 0.000001 Pi/day for 1–1,000 days, computed as 10 stroops per day. Keep this product distinct from Premium; validate Pi's amount acceptance and Testnet behavior before activation.

## 5. Internal accounting contract

Use explicit typed units. Do not store ambiguous `balance`, `points` or `value` fields without a unit:

- `pi_stroops`: integer amount used for Pi payment accounting.
- `pfos_points`: integer internal application points.
- `pfo_accounting_units`: internal PFO accounting denomination.

Rules:
- No implicit conversion between Pi and PFO/PFOs application points.
- Historical database-column identifiers retained for compatibility are not exposed as cross-repository currency or balance fields.
- No client-side balance increments.
- Every point credit/debit has an append-only ledger row, reason code, source event, policy version and idempotency key.
- The balance is a projection of ledger entries, not an editable source of truth.
- PFOs rewards are not Pi transfers or on-chain token issuance.
- A payment of Premium does not create PFOs points.
- If an approved token/point program is introduced later, it requires its own formal network, policy, issuance and redemption design.

## 6. Domain ownership and event envelope

Recommended internal event envelope:

```json
{
  "event_id": "uuid",
  "event_type": "agent.review.submitted",
  "event_version": 1,
  "occurred_at": "ISO-8601",
  "producer": "pfo-agent-economy",
  "subject_pi_uid": "verified-id",
  "correlation_id": "uuid",
  "idempotency_key": "string",
  "payload": {}
}
```

- Events are emitted through a durable outbox owned by the producer.
- Consumers deduplicate by `event_id`/idempotency key.
- Retry with bounded backoff; poison events go to a dead-letter table with operator visibility.
- No service writes directly into another service's tables.
- Only versioned event payloads and minimal required personal data are shared.
- Sensitive event payloads are encrypted or omitted; never publish private message content to analytics.

## 7. Service endpoint families

| Service | Host-integrated API family | Minimum data to return |
|---|---|---|
| Wallet | `/api/portals/wallet/v1/**` | Separate Pi amount and internal point/accounting-unit projections, ledger receipt refs, freshness |
| Intelligence | `/api/portals/intelligence/v1/**` | Source ID, observed/published times, location provenance, evidence tier, freshness and uncertainty |
| Link Sentinel | `/api/portals/link-sentinel/v1/**` | Authorized target scope, finding ID, severity, evidence, safe remediation and validation status |
| Scenario Studio | `/api/portals/scenario-studio/v1/**` | Horizon, source set, evidence tier, assumptions, scenario weights, calibration flag |
| 4D Observatory | `/api/portals/pi-4d/v1/**` | Tx/operation provenance, ledger/time, sample coverage, observed latency and unknown classifications |
| Agent Economy | `/api/portals/economy/v1/**` | Owner consent, listing version, price unit, rating provenance and ledger receipt reference |
| Cyber Defense | `/api/portals/cyber/v1/**` | CVE/source provenance, affected asset evidence, playbook controls and deployment state |
| Hermes Hosting | `/api/portals/hermes/v1/**` | User-owned device health, runtime capabilities, consent and resource boundaries; no provider key |
| Community | `/api/portals/community/v1/**` | Room/team scope, moderation state, original-language metadata and translation status |

These are proposed route namespaces, not assertions that the endpoints already exist.

## 8. Error and freshness contract

Every read model returns:
- `status`: `connected`, `partial`, `stale`, `unavailable` or `restricted`;
- `observed_at` and `source_updated_at` where known;
- `coverage` and `sample_window` when results are sampled;
- `limitations[]` for missing upstream feeds, delayed indexing or heuristic outputs.

No service substitutes fabricated zeroes or synthetic observations for unavailable providers. Distinguish a true zero result from an unavailable feed.

## 9. Community, translation and teamwork

- Store the original message as source content; display translation as a derived view with a locale label and provider/status metadata.
- If translation fails, show the original content and preserve message ordering/attachments.
- The locale comes from explicit user preference first, then device locale as a default.
- Team revenue share uses an immutable eligible-membership snapshot for each distribution period; equal shares are calculated over that snapshot and written as auditable internal accounting entries.
- Apply message reporting, user blocking, anti-spam/rate limits, moderator tools, retention controls and a documented appeal path.
- Never solicit or display wallet passphrases, private keys or unnecessary personal information in chat.

## 10. Reputation and rewards

- Agent/contract rating and user reputation are separate metrics.
- Rating records contain subject, reviewer, timestamp, review type, verified-use reference (if any), moderation state and anti-abuse decision.
- Weekly leaderboard records are snapshots, not a mutable ranking table that can silently rewrite history.
- Achievement badges have deterministic criteria and a versioned policy.
- PFOs rewards are credited only through the wallet's approved internal ledger. No direct writes to balance projections are allowed.


## 11. Shared experience, visual identity and accessibility

All nine portals share one app-shell design contract; each repository may own its domain screens but must not invent a separate profile, locale, theme or navigation system.

- **Professional portal icons:** use one consistent vector icon family and shared sizing/stroke tokens. Navigation icons use a 24×24 viewBox, consistent 1.75–2 px stroke, consistent corner language and aligned optical weight. Each portal gets a distinct semantic glyph and a matching label; never rely on color alone. Avoid mixing emoji, filled illustrations and unrelated icon libraries in the same navigation.
- **Responsive behavior:** support narrow mobile portrait, mobile landscape, tablet and desktop. Use touch targets of at least 44×44 CSS pixels, safe-area insets, keyboard-visible focus, responsive tables/cards and no horizontal page overflow. The 4D view must offer a usable mobile fallback (2D/compact mode and accessible transaction list) instead of forcing a dense desktop canvas onto a phone.
- **Theme settings:** provide system, light and dark; explicit user choice overrides device preference. Apply the same tokens to all portal routes and preserve contrast, focus and status colors in both themes.
- **Language settings:** explicit user locale overrides the device locale; the device locale is the initial default. Support RTL layout for Arabic and LTR layout for English and other locales; translate labels, dates, numbers, empty/error states and accessible names consistently. Switching locale must not change ledger units or monetary values.
- **Color semantics:** reserve 4D flow colors for the documented provenance classes (gold = verified Foresight app receipt only; turquoise/purple/green only when their origin rules are proven; red only for an authoritative restriction). Always pair the color with a legend, text label and non-color cue. Unknown origin is neutral/unclassified.
- **Profiles and reputation:** the platform profile is the identity source. Portals may contribute verified activity signals; user reputation and agent/contract ratings stay separate. Badges, progress and weekly leaderboards expose their criteria and snapshot date and never publish private identity, wallet or message data.
- **Ads:** provide an optional, non-blocking app-shell slot with user-safe placement and consent/availability handling. Pi ad-network monetization and rewarded credits remain disabled until Pi Core Team approval and server-side reward verification.
- **Community translation:** store the original message as canonical content and display a separately labelled translated view in each recipient's chosen locale. If translation fails, preserve the original and the message ordering. The paid translation entitlement is separate from the Premium subscription; the proposed price is 10 stroops per day (0.000001 Pi) for 1–1,000 selected days, subject to validation that Pi accepts the amount and completion path.
- **Moderation and teams:** public and private rooms need report, block/mute, anti-spam, moderator and appeal flows. Team revenue share is computed from an immutable eligible-member snapshot for each earning period and cannot be paid or labelled as settled before a verified Pi settlement path is approved.
- **Legal entry points:** the app shell must expose the Whitepaper, Terms of Use, Privacy Policy, Community Rules, Intellectual Property/Creator Rights and Hosting/Marketplace terms. Policies must distinguish current capabilities from roadmap items and must not claim Pi Core Team approval without written evidence.

Accessibility acceptance: keyboard navigation, visible focus, screen-reader labels, contrast in both themes, reduced-motion support, and no color-only status communication are required before a portal is considered ready for Mainnet integration.
