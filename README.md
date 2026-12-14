# Hermes Hosting

A safe onboarding and management portal for users who choose to host Hermes or another agent on their own device. Users remain responsible for external agents they install and run.

## Scope
- Local installation and runtime health checks
- Scoped workspace permissions and device pairing
- Model/provider selection and fallback settings
- Agent skill packs and audit trail
- No wallet secrets, transaction signing or unrestricted system access

## Network isolation
Separate `PI_MAINNET_API_BASE_URL` and `PI_TESTNET_API_BASE_URL` values are required for the selected Pi network. The app does not fall back to the other network. Never copy user or payment records between networks.

## Development
```bash
npm install
npm test
npm run lint
npm run build
```

The isolated repository is a foundation, not a claim that all listed services are active. Any live user content, translation billing, team revenue share, rewards or agent hosting needs a reviewed data model, RLS, consent, security and operational acceptance tests.
