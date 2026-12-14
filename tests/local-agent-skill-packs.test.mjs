import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = new URL('../solohost/hermes/skills/', import.meta.url);
const inventory = await readFile(new URL('README.md', base), 'utf8');

const skills = [
  'foresight-skill-authoring',
  'foresight-knowledge-research',
  'foresight-agent-architect',
  'foresight-contract-spec-review',
  'foresight-obsidian-curator',
];

const requiredSafetyTerms = ['local_only', 'draft', 'human', 'secret'];

for (const name of skills) {
  const source = await readFile(new URL(`${name}/SKILL.md`, base), 'utf8');

  test(`${name} has stable frontmatter and explicit local draft metadata`, () => {
    const frontmatter = source.split('\n').slice(0, 8).join('\n');
    assert.match(frontmatter, /^---\nname: [a-z0-9-]+\ndescription: .+\nmetadata:\n  status: draft_workflow\n  execution: local_only\n  output: [a-z0-9_]+\n---$/);
    assert.ok(source.includes('## Purpose'));
    assert.ok(source.includes('## Inputs'));
    assert.ok(source.includes('## Workflow'));
    assert.ok(source.includes('## Outputs'));
    assert.ok(source.includes('## Safety'));
    assert.ok(source.includes('## Local execution boundary'));
  });

  test(`${name} states baseline safety requirements`, () => {
    for (const term of requiredSafetyTerms) {
      assert.ok(source.toLowerCase().includes(term), `${name} must mention ${term}`);
    }
    assert.match(source, /does not|never|do not/i);
  });

  test(`${name} does not add remote model endpoints or executable setup commands`, () => {
    assert.doesNotMatch(source, /api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com/i);
    assert.doesNotMatch(source, /curl\s+[^\n]*\|\s*(sh|bash)|npm\s+(install|exec)\s+[^\n]*-g/i);
  });
}

test('skill inventory links all locally maintained skill packs', () => {
  for (const name of skills) {
    assert.ok(inventory.includes(name), `inventory must list ${name}`);
  }
  assert.ok(inventory.includes('not automatically cloned, installed, imported, or executed'));
  assert.ok(inventory.includes('No paid hosted inference dependency'));
  assert.ok(inventory.includes('does not modify Supabase, Vercel'));
});

test('existing agent builder is not redefined as a deployed agent runtime', async () => {
  const existing = await readFile(new URL('foresight-agent-builder/SKILL.md', base), 'utf8');
  assert.match(existing, /draft/i);
  assert.match(existing, /sign transactions, deploy contracts, transfer Pi/i);
  assert.match(existing, /read-only/i);
});



test('SoloHost refreshes all six local skills from one immutable revision with bounded atomic writes', async () => {
  const compose = await readFile(new URL('../solohost/hermes/docker-compose.yml', import.meta.url), 'utf8');
  const packageReadme = await readFile(new URL('../solohost/hermes/README.md', import.meta.url), 'utf8');
  const pinnedRevision = 'f1bccbbf84a868664e8ffbf18c36f1e09b43ea9f3f2babd233b0f6bcc45cdd18';
  const installedSkills = [
    'foresight-agent-builder',
    'foresight-skill-authoring',
    'foresight-knowledge-research',
    'foresight-agent-architect',
    'foresight-contract-spec-review',
    'foresight-obsidian-curator',
  ];

  assert.ok(compose.includes(pinnedRevision), 'skill source revision must be immutable');
  assert.match(compose, /ThreadPoolExecutor\(max_workers=4\)/);
  assert.ok(compose.includes('response.read(65537)'), 'downloads must be bounded before writing');
  assert.ok(compose.includes('len(skill_content) > 65536'), 'each skill must be capped at 64 KiB');
  assert.ok(compose.includes('temporary.replace(target)'), 'skill writes must be atomic');
  assert.ok(compose.includes('keeping its existing local copy'), 'failed refresh must preserve local skills');
  for (const name of installedSkills) {
    assert.ok(compose.includes('("' + name + '",'), 'SoloHost installer must sync ' + name);
  }
  assert.ok(compose.includes('"/solohost/hermes/skills/"'));
  assert.ok(compose.includes('+ skill_name'));
  assert.ok(compose.includes('"/SKILL.md"'));
  assert.ok(packageReadme.includes('All six skills are refreshed from an immutable Foresight repository revision'));
});
