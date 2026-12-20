import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const agent = await readFile(path.join(root, 'remote-agent', 'Agent.ps1'), 'utf8');
const installer = await readFile(path.join(root, 'remote-agent', 'Install.ps1'), 'utf8');
const manifest = JSON.parse(await readFile(path.join(root, 'remote-agent', 'agent-version.json'), 'utf8'));
const readme = await readFile(path.join(root, 'remote-agent', 'README-AR.md'), 'utf8');

test('agent pins the private repository and trusted issue owner', () => {
  assert.match(agent, /Ze0ro99\\/Hermes-hosting/);
  assert.match(agent, /issue\\.user\\.login -ne \\$Owner/);
  assert.match(agent, /REMOTE-OPS/);
});

test('remote requests validate protocol, device, requester, UUID, and expiry', () => {
  assert.match(agent, /foresight\\.remote-ops\\.v1/);
  assert.match(agent, /device_id -eq \\$config\\.device_id/i);
  assert.match(agent, /requested_by -eq \\$Owner/i);
  assert.match(agent, /expires_at_utc/);
  assert.match(agent, /AddMinutes\\(15\\)/);
});

test('poller skips processed issues and closes failed tasks', () => {
  assert.match(agent, /contains \\[string\\]\\$i\\.id/);
  assert.match(agent, /Task failed; no fallback was run/);
  assert.match(agent, /Task failed; no fallback was run[^\\n]*CloseIssue/);
});

test('Docker accepts local Desktop contexts only and exposes no arbitrary shell', () => {
  assert.match(agent, /DOCKER_HOST/);
  assert.match(agent, /desktop-linux/);
  assert.match(agent, /npipe:\\/\\/|unix:\\/\\//);
  assert.doesNotMatch(agent, /Invoke-Expression/);
  assert.doesNotMatch(agent, /cmd\\.exe/);
});

test('Pi Node, Stellar, and destructive Docker operations are permanently blocked', () => {
  for (const task of ['restart_pi_network','docker_compose_up','docker_compose_down','docker_prune','docker_volume_rm','arbitrary_shell']) {
    assert.ok(agent.includes(task), `missing denial for ${task}`);
    assert.equal(manifest.allowed_tasks.includes(task), false);
  }
  assert.match(agent, /cannot be remotely restarted/);
});

test('only the exact Hermes WebUI image can be restarted with explicit confirmation', () => {
  assert.match(agent, /ghcr\\.io\\/nesquena\\/hermes-webui:0\\.52\\.458/);
  assert.match(agent, /RESTART_HERMES_WEBUI/);
  assert.ok(manifest.allowed_tasks.includes('restart_hermes_webui'));
});

test('installer stores a current-user DPAPI token and creates a limited interactive task', () => {
  assert.match(installer, /ConvertFrom-SecureString/);
  assert.match(installer, /LogonType Interactive/);
  assert.match(installer, /RunLevel Limited/);
  assert.match(installer, /Issues: Read and write/);
  assert.match(installer, /Metadata: Read-only/);
});

test('agent enforces daily/poll caps and reviewed-only manual updates', () => {
  assert.match(agent, /DailyTaskLimit = 20/);
  assert.match(agent, /Start-Sleep -Seconds 60/);
  assert.equal(manifest.daily_task_limit, 20);
  assert.equal(manifest.poll_interval_seconds, 60);
  assert.equal(manifest.update_policy, 'reviewed-pr-only');
  assert.match(readme, /لا يستبدل نفسه تلقائيًا/);
});

test('agent reports backups by file metadata only', () => {
  assert.match(agent, /backup_inventory/);
  assert.match(agent, /LastWriteTimeUtc/);
  assert.match(agent, /file contents were not opened/i);
});