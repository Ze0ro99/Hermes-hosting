# CISA-linked layered cyber-defense drafts

The Cyber Defense portal uses the existing cached CISA Known Exploited Vulnerabilities (KEV) feed. A Pioneer may select up to five CVE records and generate a checklist draft with source references, catalog dates, due dates, and CISA-required action text.

Each selected CVE creates three review tasks: confirm local product/version exposure and preserve evidence; plan the vendor/CISA-required remediation; and verify the fixed state and monitor for recurrence. The source catalog's ransomware-use field is shown only as that catalog's indicator. It is not converted into a severity score or a claim that the user's environment is compromised.

**Important boundary:** KEV membership is global intelligence, not asset-specific detection. The draft asks the owner to verify inventory and exposure first. Tasks are manual and require owner approval. The portal does not isolate systems, patch software, rotate credentials, block traffic, deploy infrastructure, or execute a response.

The original five-stage playbooks remain available when the KEV feed is unavailable. Draft tasks can be checked locally and copied with source references for use in an approved incident process. The checklist is not persisted as a security case-management record.