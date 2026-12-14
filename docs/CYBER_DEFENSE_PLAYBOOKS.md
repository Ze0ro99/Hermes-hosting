# Layered cyber-defense playbooks

The Cyber Defense portal combines the CISA Known Exploited Vulnerabilities (KEV) catalog with five operator checklists:

1. Isolate and preserve evidence.
2. Support and continuity.
3. Build a clean recovery layer.
4. Migrate and cut over.
5. Monitor and harden.

The checklists provide prerequisites, tasks, and stage exit criteria. Progress is stored only in the current browser component state; no incident records are written to Supabase.

**Safety boundary:** these are planning templates, not automated response controls. They do not isolate hosts, disable accounts, rotate credentials, deploy infrastructure, or move data. Operators must verify scope, obtain owner authorization, preserve evidence, and establish a rollback path before taking action. The portal does not claim that a listed CVE is present in the user's environment.
