[CmdletBinding()]
param([switch]$Uninstall)

$ErrorActionPreference = 'Stop'
$TaskName = 'Foresight Home Remote Agent'
$InstallDir = Join-Path $env:LOCALAPPDATA 'ForesightHomeAgent'

if ($Uninstall) {
    $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($task) {
        Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    }
    Write-Host "Scheduled task removed. Encrypted credentials and state remain in $InstallDir."
    exit 0
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker CLI was not found.' }
if ($env:DOCKER_HOST) { throw 'DOCKER_HOST is set; remote Docker endpoints are refused.' }
$context = (& docker context show 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or @('default','desktop-linux','desktop-windows') -notcontains $context) { throw 'Unapproved Docker context.' }
$endpoint = (& docker context inspect --format '{{.Endpoints.docker.Host}}' 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or $endpoint -notmatch '^(npipe://|unix:///)') { throw 'Docker endpoint is not local.' }
$version = (& docker version --format '{{.Server.Version}}' 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or -not $version) { throw 'Docker Engine did not respond.' }

$agentSource = Join-Path $PSScriptRoot 'Agent.ps1'
$manifestSource = Join-Path $PSScriptRoot 'agent-version.json'
if (-not (Test-Path $agentSource) -or -not (Test-Path $manifestSource)) { throw 'Agent package files are missing.' }
$parseTokens = $null
$parseErrors = $null
[System.Management.Automation.Language.Parser]::ParseFile($agentSource,[ref]$parseTokens,[ref]$parseErrors) | Out-Null
if ($parseErrors.Count -gt 0) {
    $parseErrors | ForEach-Object { Write-Host $_.Message -ForegroundColor Red }
    throw 'Agent.ps1 failed Windows PowerShell syntax validation; nothing was installed.'
}

Write-Host 'Foresight Home Remote Agent' -ForegroundColor Cyan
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
