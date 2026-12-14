# Obsidian upstream references

Foresight Paths uses the public format specifications and documented workflows below. The application does **not** wholesale clone or execute these repositories. Revisions must be pinned to immutable commit SHAs and licenses re-checked before any source is vendored.

| Upstream | Intended use | Integration decision |
|---|---|---|
| [obsidian-skills](https://github.com/obsidianmd/obsidian-skills) | Agent Skills for Markdown, Bases, JSON Canvas, CLI and Defuddle | MIT; project-authored focused skills are maintained under `skills/obsidian/`; upstream content is not installed or run. |
| [jsoncanvas](https://github.com/obsidianmd/jsoncanvas) | JSON Canvas 1.0 format | MIT; implement only the open file format; no upstream runtime code is copied. |
| [kepano-obsidian](https://github.com/kepano/kepano-obsidian) | Bottom-up vault organization | MIT; use as an organizational reference for the original PioneerVault template. |
| [obsidian-minimal](https://github.com/kepano/obsidian-minimal) | Visual design reference | MIT; do not copy theme CSS/assets, logos, or Obsidian-specific theme code into the Foresight web app. Build Foresight design tokens independently. |
| [obsidian-clipper](https://github.com/obsidianmd/obsidian-clipper) | Browser clipping workflow | MIT; future optional handoff/export integration; no browser extension permissions or background page capture in this phase. |
| [obsidian-importer](https://github.com/obsidianmd/obsidian-importer) | Import workflow reference | MIT; future user-driven import staging; do not run imported scripts, plugins, or attachments. |
| [obsidian-sample-plugin](https://github.com/obsidianmd/obsidian-sample-plugin) | Future standalone Obsidian plugin scaffold | 0BSD; no plugin is built or installed by the web application in this phase. |
| [obsidian-help](https://github.com/obsidianmd/obsidian-help) | User help and documentation reference | No SPDX license was returned by GitHub repository metadata at review time; link-only, do not mirror or redistribute. |

## Licensing
GitHub repository metadata reports MIT for Obsidian Skills, JSON Canvas, the kepano vault template, Minimal, Web Clipper and Importer; the sample plugin is 0BSD. The Help repository had no SPDX license in the metadata response and is link-only. This integration copies no upstream code or theme assets, so it currently carries no third-party CSS/artwork; any future vendoring must preserve the exact license text and attribution. References: [Skills license](https://github.com/obsidianmd/obsidian-skills/blob/main/LICENSE), [JSON Canvas license](https://github.com/obsidianmd/jsoncanvas/blob/main/LICENSE), [Vault license](https://github.com/kepano/kepano-obsidian/blob/main/LICENSE), [Minimal license](https://github.com/kepano/obsidian-minimal/blob/master/LICENSE), [Clipper license](https://github.com/obsidianmd/obsidian-clipper/blob/main/LICENSE), [Importer license](https://github.com/obsidianmd/obsidian-importer/blob/master/LICENSE), [Sample plugin license](https://github.com/obsidianmd/obsidian-sample-plugin/blob/main/LICENSE).

## Update procedure
1. Check upstream changelog and security notices.
2. Record the upstream commit SHA and license text in this manifest.
3. Review changed skills as untrusted instructions; do not install or run their shell snippets automatically.
4. Adapt only the needed format rules and add tests.
5. Never vendor a repository into production without a dedicated license and supply-chain review.
