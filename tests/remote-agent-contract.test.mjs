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
  assert.ok(agent.includes('Ze0ro99/Hermes-hosting'));
  assert.ok(agent.includes('issue.user.login -ne $Owner'));
  assert.ok(agent.includes('[REMOTE-OPS]'));
});

test('remote requests validate protocol, device, requester, UUID and expiry', () => {
  assert.ok(agent.includes('foresight.remote-ops.v1'));
  assert.ok(agent.includes('device_id -eq $config.device_id'));
  assert.ok(agent.includes('requested_by -eq $Owner'));
  assert.ok(agent.includes('expires_at_utc'));
  assert.ok(agent.includes('AddMinutes(15)'));
});

test('poller skips processed issues and closes failed tasks', () => {
  assert.ok(agent.includes('contains [string]$i.id'));
  assert.ok(agent.includes('Task failed; no fallback was run.'));
  assert.ok(agent.includes('CloseIssue $issue.number}catch{}'));
});

test('Docker accepts only local Desktop contexts and no arbitrary shell is exposed', () => {
  assert.ok(agent.includes('DOCKER_HOST'));
  assert.ok(agent.includes('desktop-linux'));
  assert.ok(agent.includes('npipe://|unix:///'));
  assert.equal(agent.includes('Invoke-Expression'), false);
  assert.equal(agent.includes('cmd.exe'), false);
});

test('Pi Node and destructive Docker operations are hard-denied', () => {
  for (const task of ['restart_pi_network','docker_compose_up','docker_compose_down','docker_prune','docker_volume_rm','arbitrary_shell']) {
    assert.ok(agent.includes(task), 'missing denial for ' + task);
    assert.equal(manifest.allowed_tasks.includes(task), false);
  }
  assert.ok(agent.includes('cannot be remotely restarted'));
});

test('only the exact Hermes WebUI image can be restarted with explicit confirmation', () => {
  assert.ok(agent.includes('ghcr.io/nesquena/hermes-webui:0.52.458'));
  assert.ok(agent.includes('RESTART_HERMES_WEBUI'));
  assert.ok(manifest.allowed_tasks.includes('restart_hermes_webui'));
});

test('installer uses DPAPI and a limited interactive scheduled task', () => {
  assert.ok(installer.includes('ConvertFrom-SecureString'));
  assert.ok(installer.includes('LogonType Interactive'));
  assert.ok(installer.includes('RunLevel Limited'));
  assert.ok(installer.includes('Issues: Read and write'));
  assert.ok(installer.includes('Metadata: Read-only'));
});

test('agent enforces hourly and daily limits and reviewed-only updates', () => {
  assert.ok(agent.includes('DailyTaskLimit = 20'));
  assert.ok(agent.includes('Start-Sleep -Seconds 60'));
  assert.equal(manifest.daily_task_limit, 20);
  assert.equal(manifest.poll_interval_seconds, 60);
  assert.equal(manifest.update_policy, 'reviewed-pr-only');
  assert.ok(readme.includes('لا يستبدل نفسه تلقائيًا'));
});

test('backup inventory reports metadata without opening backup contents', () => {
  assert.ok(agent.includes('backup_inventory'));
  assert.ok(agent.includes('LastWriteTimeUtc'));
  assert.ok(agent.includes('file contents were not opened'));
});