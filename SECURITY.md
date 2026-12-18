# Security Policy

## Scope

Hermes and BYO-agent local hosting for user-controlled devices. Do not collect wallet seeds or private keys, sign Pi transactions, perform unrestricted shell actions, or weaken local device permissions. Provider credentials remain local/server-only and logs must redact secrets.

A planning document or sample UI does not prove that a feature is live, safe, independently reviewed or production-ready. Verify the code and deployment state separately.

## Reporting a vulnerability

Do not publish vulnerabilities, access tokens, credentials, wallet material, personal information, private messages or payment identifiers in public issues or pull requests. Use GitHub Private Vulnerability Reporting if enabled. Otherwise contact the repository owner privately through GitHub and request a secure reporting route.

Provide the affected commit/release, impact, sanitized reproduction steps and the minimum evidence needed to reproduce.

## Safe testing

Only test resources and accounts you own or are explicitly authorized to assess. Avoid destructive testing, denial of service, unauthorized data access, persistence or actions affecting real users and funds. Stop testing if another user's private information appears.

## Supported versions

Security fixes are assessed against the latest code on `main`. A source change does not imply a Production deployment or feature activation.
