import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const agent = await readFile(path.join(root, 'remote-agent', 'Agent.ps1'));
const installer = await readFile(path.join(root, 'remote-agent', 'Install.ps1'), 'utf8');
const manifestText = await readFile(path.join(root, 'remote-agent', 'agent-version.json'), 'utf8');
const manifest = JSON.parse(manifestText);
const readme = await readFile(path.join(root, 'remote-agent', 'README-AR.md'), 'utf8');

function gitBlobSha256(bytes) {
  const header = Buffer.from('blob ' + bytes.length + '\0', 'ascii');
  return createHash('sha256').update(Buffer.concat([header, bytes])).digest('hex');
}

test('agent pins the private repository and trusted issue owner', () => {
  const source = agent.toString('utf8');
  assert.ok(source.includes('Ze0ro99/Hermes-hosting'));
  assert.ok(source.includes('issue.user.login -ne $Owner'));
  assert.ok(source.includes('REMOTE-OPS'));
});

test('remote requests validate protocol, device, requester, UUID and expiry', () => {
  const source = agent.toString('utf8');
  assert.ok(source.includes('foresight.remote-ops.v1'));
  assert.ok(source.includes('device_id -eq $config.device_id'));
  assert.ok(source.includes('requested_by -eq $Owner'));
  assert.ok(source.includes('expires_at_utc'));
  assert.ok(source.includes('AddMinutes(15)'));
});

test('poller skips processed issues and closes failed tasks', () => {
  const source = agent.toString('utf8');
  assert.ok(source.includes('contains [string]$i.id'));
  assert.ok(source.includes('Task failed; no fallback was run.'));
  assert.ok(source.includes('CloseIssue $issue.number}catch{}'));
});

test('Docker accepts only local Desktop contexts and no arbitrary shell is exposed', () => {
  const source = agent.toString('utf8');
  assert.ok(source.includes('DOCKER_HOST'));
  assert.ok(source.includes('desktop-linux'));
  assert.ok(source.includes('npipe://|unix:///'));
  assert.equal(source.includes('Invoke-Expression'), false);
  assert.equal(source.includes('cmd.exe'), false);
});

test('Pi Node and destructive Docker operations are hard-denied', () => {
  const source = agent.toString('utf8');
  for (const task of ['restart_pi_network','docker_compose_up','docker_compose_down','docker_prune','docker_volume_rm','arbitrary_shell']) {
    assert.ok(source.includes(task), 'missing denial for ' + task);
    assert.equal(manifest.allowed_tasks.includes(task), false);
  }
  assert.ok(source.includes('cannot be remotely restarted'));
});

test('only the exact Hermes WebUI image can be restarted with explicit confirmation', () => {
  const source = agent.toString('utf8');
  assert.ok(source.includes('ghcr.io/nesquena/hermes-webui:0.52.458'));
  assert.ok(source.includes('RESTART_HERMES_WEBUI'));
  assert.ok(manifest.allowed_tasks.includes('restart_hermes_webui'));
});

test('installer authenticates its expected Git blob ID and pins all package payloads', () => {
  const source = installer;
  assert.ok(source.includes('ExpectedInstallerBlobSha256'));
  assert.ok(source.includes('Get-GitBlobSha256'));
  assert.ok(source.includes('96a2a0615bfb82d51d990af506d539570ecf5c3d30ec21417ee5c5ab9f7a51da'));
  assert.ok(source.includes('48e92c524df035d6d550c4d4a1528f67a80d04d1c3c21a627187b73ad06a6465'));
  assert.ok(source.includes('d64d865f4691094dcffdef9cd6c85fc5b50f8953b0443fa3f66dc63e79bbdfeb'));
  assert.ok(source.includes('remote-agent-contract.test.mjs'));
  const selfCheck = source.indexOf('$actualInstallerBlob =');
  const uninstall = source.indexOf('if ($Uninstall)');
  assert.ok(selfCheck >= 0 && selfCheck < uninstall,
    'installer self-integrity must be checked before uninstall or install actions');
  const check = source.indexOf("Assert-PackageFile -Path $agentSource");
  const docker = source.indexOf("Get-Command docker");
  const token = source.indexOf("Read-Host 'GitHub token (hidden input)'");
  const write = source.indexOf('New-Item -ItemType Directory -Path $InstallDir');
  assert.ok(check >= 0 && check < docker && check < token && check < write,
    'payload integrity checks must precede Docker checks, token entry and installation writes');
});

test('installer uses DPAPI and a limited interactive scheduled task', () => {
  assert.ok(installer.includes('ConvertFrom-SecureString'));
  assert.ok(installer.includes('LogonType Interactive'));
  assert.ok(installer.includes('RunLevel Limited'));
  assert.ok(installer.includes('Issues: Read and write'));
  assert.ok(installer.includes('Metadata: Read-only'));
});

test('agent enforces hourly and daily limits and reviewed-only updates', () => {
  const source = agent.toString('utf8');
  assert.ok(source.includes('daily_count -ge 20'));
  assert.ok(source.includes('Start-Sleep -Seconds 60'));
  assert.equal(manifest.daily_task_limit, 20);
  assert.equal(manifest.poll_interval_seconds, 60);
  assert.equal(manifest.update_policy, 'reviewed-pr-only');
  assert.ok(readme.includes('لا يحدّث الوكيل نفسه تلقائيًا'));
});

test('backup inventory reports metadata without opening backup contents', () => {
  const source = agent.toString('utf8');
  assert.ok(source.includes('backup_inventory'));
  assert.ok(source.includes('LastWriteTimeUtc'));
  assert.ok(source.includes('contents were not opened.'));
});

test('packaged files match their pinned Git blob SHA-256 identifiers', () => {
  assert.equal(gitBlobSha256(agent), '96a2a0615bfb82d51d990af506d539570ecf5c3d30ec21417ee5c5ab9f7a51da');
  assert.equal(gitBlobSha256(Buffer.from(manifestText, 'utf8')), '48e92c524df035d6d550c4d4a1528f67a80d04d1c3c21a627187b73ad06a6465');
  assert.equal(gitBlobSha256(Buffer.from(readme, 'utf8')), 'd64d865f4691094dcffdef9cd6c85fc5b50f8953b0443fa3f66dc63e79bbdfeb');
  assert.equal(manifest.version, '0.1.1');
  assert.ok(readme.includes('تنبيه سلامة الحزمة'));
  assert.ok(readme.includes('تم التحقق من ملف المثبّت.'));
});
