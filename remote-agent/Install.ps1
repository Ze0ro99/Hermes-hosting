[CmdletBinding()]
param(
    [switch]$Uninstall,
    [string]$ExpectedInstallerBlobSha256
)

$ErrorActionPreference = 'Stop'
$TaskName = 'Foresight Home Remote Agent'
$InstallDir = Join-Path $env:LOCALAPPDATA 'ForesightHomeAgent'

function Get-GitBlobSha256 {
    param([Parameter(Mandatory = $true)][string]$Path)

    $bytes = [IO.File]::ReadAllBytes($Path)
    $header = [Text.Encoding]::ASCII.GetBytes(('blob ' + $bytes.Length + [char]0))
    $payload = New-Object byte[] ($header.Length + $bytes.Length)
    [Buffer]::BlockCopy($header, 0, $payload, 0, $header.Length)
    [Buffer]::BlockCopy($bytes, 0, $payload, $header.Length, $bytes.Length)
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $digest = $sha.ComputeHash($payload)
    }
    finally {
        $sha.Dispose()
    }
    return ([BitConverter]::ToString($digest)).Replace('-', '').ToLowerInvariant()
}

function Assert-PackageFile {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$ExpectedBlobSha256,
        [Parameter(Mandatory = $true)][string]$Label
    )

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Package integrity failure: required file is missing: $Label"
    }
    $actual = Get-GitBlobSha256 -Path $Path
    if ($actual -ne $ExpectedBlobSha256.ToLowerInvariant()) {
        throw "Package integrity failure: $Label does not match the reviewed Git object. Nothing was installed."
    }
}

if ($Uninstall) {
    $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($task) {
        Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    }
    Write-Host "Scheduled task removed. Encrypted credentials and state remain in $InstallDir."
    exit 0
}

if ([string]::IsNullOrWhiteSpace($ExpectedInstallerBlobSha256) -or
    $ExpectedInstallerBlobSha256 -notmatch '^[a-fA-F0-9]{64}$') {
    throw 'Before running the installer, independently verify its Git blob SHA-256 and pass it with -ExpectedInstallerBlobSha256.'
}
$actualInstallerBlob = Get-GitBlobSha256 -Path $PSCommandPath
if ($actualInstallerBlob -ne $ExpectedInstallerBlobSha256.ToLowerInvariant()) {
    throw 'Installer integrity failure: Install.ps1 does not match the independently approved Git blob SHA-256.'
}

# These expected object IDs are pinned in the reviewed installer. Checks run before
# Docker access, token entry, directory creation, credential storage, or task creation.
$agentSource = Join-Path $PSScriptRoot 'Agent.ps1'
$manifestSource = Join-Path $PSScriptRoot 'agent-version.json'
$readmeSource = Join-Path $PSScriptRoot 'README-AR.md'
$testsSource = Join-Path (Split-Path -Parent $PSScriptRoot) 'tests\remote-agent-contract.test.mjs'

Assert-PackageFile -Path $agentSource -ExpectedBlobSha256 '96a2a0615bfb82d51d990af506d539570ecf5c3d30ec21417ee5c5ab9f7a51da' -Label 'Agent.ps1'
Assert-PackageFile -Path $manifestSource -ExpectedBlobSha256 '48e92c524df035d6d550c4d4a1528f67a80d04d1c3c21a627187b73ad06a6465' -Label 'agent-version.json'
Assert-PackageFile -Path $readmeSource -ExpectedBlobSha256 '137f1a514730c88891e77c69fc3804339a4e22b4c7c7ddcd2835a436334ef413' -Label 'README-AR.md'
Assert-PackageFile -Path $testsSource -ExpectedBlobSha256 '24264f2dcc5049618e125b372bc23ab0bb4b02773e6c5de1c56b1cb62a6a852e' -Label 'tests/remote-agent-contract.test.mjs'

$manifest = Get-Content -LiteralPath $manifestSource -Raw | ConvertFrom-Json
if ($manifest.name -ne 'Foresight Home Remote Agent' -or
    $manifest.version -ne '0.1.1' -or
    $manifest.protocol -ne 'foresight.remote-ops.v1' -or
    $manifest.source_repository -ne 'Ze0ro99/Hermes-hosting' -or
    $manifest.source_branch -ne 'feature/phone-controlled-home-agent') {
    throw 'Package manifest identity or version is invalid. Nothing was installed.'
}

$parseTokens = $null
$parseErrors = $null
[System.Management.Automation.Language.Parser]::ParseFile($agentSource, [ref]$parseTokens, [ref]$parseErrors) | Out-Null
if ($parseErrors.Count -gt 0) {
    $parseErrors | ForEach-Object { Write-Host $_.Message -ForegroundColor Red }
    throw 'Agent.ps1 failed Windows PowerShell syntax validation; nothing was installed.'
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker CLI was not found.' }
if ($env:DOCKER_HOST) { throw 'DOCKER_HOST is set; remote Docker endpoints are refused.' }
$context = (& docker context show 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or @('default','desktop-linux','desktop-windows') -notcontains $context) { throw 'Unapproved Docker context.' }
$endpoint = (& docker context inspect --format '{{.Endpoints.docker.Host}}' 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or $endpoint -notmatch '^(npipe://|unix:///)') { throw 'Docker endpoint is not local.' }
$version = (& docker version --format '{{.Server.Version}}' 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or -not $version) { throw 'Docker Engine did not respond.' }

Write-Host 'Foresight Home Remote Agent v0.1.1' -ForegroundColor Cyan
Write-Host 'Create a GitHub fine-grained token restricted to Ze0ro99/Hermes-hosting only:'
Write-Host '  Issues: Read and write'
Write-Host '  Contents: Read-only'
Write-Host '  Metadata: Read-only (mandatory)'
Write-Host 'Do not paste the token into ChatGPT, issues, comments, or logs.'
$secure = Read-Host 'GitHub token (hidden input)' -AsSecureString
if ($secure.Length -lt 20) { throw 'Token appears too short.' }
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }

$headers = @{
    Authorization = "Bearer $token"
    Accept = 'application/vnd.github+json'
    'X-GitHub-Api-Version' = '2022-11-28'
    'User-Agent' = 'Foresight-Home-Agent-Installer'
}
$remote = Invoke-RestMethod -Method GET -Uri 'https://api.github.com/repos/Ze0ro99/Hermes-hosting' -Headers $headers -TimeoutSec 20
if (-not $remote.private -or $remote.full_name -ne 'Ze0ro99/Hermes-hosting') { throw 'Expected private repository was not verified.' }

New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
Copy-Item -LiteralPath $agentSource -Destination (Join-Path $InstallDir 'Agent.ps1') -Force
Copy-Item -LiteralPath $manifestSource -Destination (Join-Path $InstallDir 'agent-version.json') -Force
$encrypted = ConvertFrom-SecureString -SecureString $secure
Set-Content -LiteralPath (Join-Path $InstallDir 'github-token.dpapi') -Value $encrypted -Encoding UTF8

$config = [ordered]@{
    owner = 'Ze0ro99'
    repository = 'Ze0ro99/Hermes-hosting'
    device_id = [guid]::NewGuid().ToString()
    protocol = 'foresight.remote-ops.v1'
    poll_interval_seconds = 60
    daily_task_limit = 20
    created_at_utc = (Get-Date).ToUniversalTime().ToString('o')
}
$config | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $InstallDir 'agent-config.json') -Encoding UTF8

$currentUser = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$actionArgs = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + (Join-Path $InstallDir 'Agent.ps1') + '" -Loop'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $actionArgs
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $currentUser
$principal = New-ScheduledTaskPrincipal -UserId $currentUser -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew
$task = New-ScheduledTask -Action $action -Trigger $trigger -Principal $principal -Settings $settings
Register-ScheduledTask -TaskName $TaskName -InputObject $task -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName

Write-Host ''
Write-Host 'Installation complete.' -ForegroundColor Green
Write-Host "Device ID: $($config.device_id)"
Write-Host "Scheduled Task: $TaskName"
Write-Host "Docker context: $context; Engine: $version"
Write-Host "Installed under: $InstallDir"
Write-Host 'Runs under the current Windows user, polls GitHub every minute, and uses no inbound port.'
Write-Host 'The PC must remain on, online, and the user logged in; screen lock is okay.'
Write-Host 'No Docker container, image, volume, Pi Desktop setting, or Windows power setting was changed.'
