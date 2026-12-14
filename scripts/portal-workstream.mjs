import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CONFIG_URL = new URL('../config/portal-workstreams.json', import.meta.url);

export function loadPortalWorkstreams() {
  const config = JSON.parse(readFileSync(CONFIG_URL, 'utf8'));
  if (!Array.isArray(config.portals) || config.portals.length !== 9) {
    throw new Error('Portal registry must contain exactly nine workstreams.');
  }
  return config;
}

export function resolvePortalWorkstream(branch, config = loadPortalWorkstreams()) {
  if (typeof branch !== 'string' || !/^portal\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(branch)) {
    throw new Error('Expected a portal/<slug> branch name.');
  }
  const portal = config.portals.find((item) => item.branch === branch);
  if (!portal) throw new Error(`Branch is not registered: ${branch}`);
  return portal;
}

function normalizeRepositoryPath(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const path = value.trim().replaceAll('\\', '/');
  if (path.startsWith('/') || /^[A-Za-z]:/.test(path)) return null;
  const segments = path.split('/');
  if (segments.some((segment) => segment === '..' || segment === '.')) return null;
  return path;
}

export function validatePortalChangeSet(branch, changedPaths, config = loadPortalWorkstreams()) {
  const portal = resolvePortalWorkstream(branch, config);
  const paths = Array.isArray(changedPaths) ? changedPaths : [];
  const normalized = paths.map(normalizeRepositoryPath);
  const invalidPaths = paths.filter((_, index) => normalized[index] === null);
  const safePaths = normalized.filter(Boolean);
  const allowedRoots = [`${portal.modulePath}/`, `${portal.testPath}/`];
  const unexpectedPaths = safePaths.filter((path) => !allowedRoots.some((root) => path.startsWith(root)));
  return {
    valid: invalidPaths.length === 0 && unexpectedPaths.length === 0 && safePaths.length > 0,
    portalId: portal.id,
    modulePath: portal.modulePath,
    testPath: portal.testPath,
    changedPaths: safePaths,
    invalidPaths,
    unexpectedPaths,
    message: invalidPaths.length
      ? 'One or more paths are unsafe or malformed.'
      : unexpectedPaths.length
        ? 'This portal branch may change only its module directory and matching test directory.'
        : safePaths.length === 0
          ? 'No module changes were found to export.'
          : 'Portal change set is isolated and ready for a pull request.',
  };
}

export function buildPortalExportBody(portal) {
  return [
    `## ${portal.name} — portal branch export`,
    '',
    portal.scope,
    '',
    '### Integration contract',
    `- Source of truth: \`Ze0ro99/Foresight-Paths-M\`; target: \`main\`.`,
    `- Module ownership: \`${portal.modulePath}/\`; tests: \`${portal.testPath}/\`.`,
    '- This PR is the only supported export path from the workstream to the parent application.',
    '- Auto-merge and Production deployment are disabled; review and exact-head checks remain required.',
    '- Shared shell, authentication, Pi checkout, subscriptions and environment secrets remain centrally owned.',
    '',
    '### Network and economy',
    '- Mainnet is the production network; Testnet must use isolated app registration, project, and credentials.',
    '- Pi remains the settlement currency where checkout is supported. PFO/PFOs remain internal points, not transferable tokens.',
    '- Existing Mainnet receipts, entitlements, and wallet history are not rewritten or migrated.',
    '',
    '### Readiness',
    '- This PR exports only the scoped portal module and its tests. It does not claim the portal is production-complete.',
    '- CI and isolated Cloudflare Preview are run for the exact branch head.',
    '- Merge only after implementation, security review, accessibility, localization, and acceptance tests pass.',
    '',
    '### Scope guardrails',
    ...portal.guardrails.map((item) => `- ${item}`),
  ].join('\n');
}

function runCli(argv) {
  const [action, branch, ...args] = argv;
  if (action === 'describe') {
    const portal = resolvePortalWorkstream(branch);
    process.stdout.write(JSON.stringify(portal));
    return;
  }
  if (action === 'validate') {
    const result = validatePortalChangeSet(branch, args);
    process.stdout.write(JSON.stringify(result));
    if (!result.valid) process.exitCode = 1;
    return;
  }
  if (action === 'body') {
    process.stdout.write(buildPortalExportBody(resolvePortalWorkstream(branch)));
    return;
  }
  throw new Error('Usage: portal-workstream.mjs <describe|validate|body> <portal/slug> [changed paths...]');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}