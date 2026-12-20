[CmdletBinding()]
param([switch]$Loop,[switch]$Once,[switch]$ValidateOnly)
$ErrorActionPreference="Stop"
$Owner="Ze0ro99"
$Repo="Ze0ro99/Hermes-hosting"
$Protocol="foresight.remote-ops.v1"
$Root=$PSScriptRoot
$ConfigPath=Join-Path $Root "agent-config.json"
$TokenPath=Join-Path $Root "github-token.dpapi"
$StatePath=Join-Path $Root "agent-state.json"
$LogPath=Join-Path $Root "agent.log"
$Token=$null
$Headers=$null

function Redact([string]$s) {
  $s=$s -replace "(?i)(bearer\s+)[A-Za-z0-9._~+/-]{16,}",'$1[REDACTED]'
  $s=$s -replace "(?i)(password|passphrase|token|secret|api[_-]?key|private[_-]?key|mnemonic|seed)(\s*[:=]\s*)[^\s,;]+",'$1$2[REDACTED]'
  $s=$s -replace "\b0x[0-9a-fA-F]{64}\b","[REDACTED_KEY]"
  if($s.Length -gt 5000){$s=$s.Substring(0,5000)+" [TRUNCATED]"}
  return $s
}
function Log([string]$s) {
  try { Add-Content -LiteralPath $LogPath -Value ((Get-Date).ToUniversalTime().ToString("o")+" "+(Redact $s)) -Encoding UTF8 } catch {}
}
function Config {
  $c=Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
  if($c.owner -ne $Owner -or $c.repository -ne $Repo -or -not $c.device_id){throw "Trusted config mismatch."}
  return $c
}
function InitToken {
  $encrypted=(Get-Content -LiteralPath $TokenPath -Raw).Trim()
  $secure=ConvertTo-SecureString $encrypted
  $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try{$script:Token=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
  $script:Headers=@{Authorization="Bearer $script:Token";Accept="application/vnd.github+json";"X-GitHub-Api-Version"="2022-11-28";"User-Agent"="Foresight-Home-Agent/0.1.1"}
}
function Gh([string]$method,[string]$path,[object]$body=$null) {
  if($path -notmatch "^/repos/Ze0ro99/Hermes-hosting(/|\?)"){throw "Blocked GitHub path."}
  $uri="https://api.github.com"+$path
  try {
    if($null -eq $body){return Invoke-RestMethod -Method $method -Uri $uri -Headers $script:Headers -TimeoutSec 20}
    return Invoke-RestMethod -Method $method -Uri $uri -Headers $script:Headers -ContentType "application/json" -Body ($body|ConvertTo-Json -Depth 8 -Compress) -TimeoutSec 20
  } catch {
    $response=$_.Exception.Response
    if($response -and $response.Headers["X-RateLimit-Remaining"] -eq "0"){
      $reset=0;[void][int]::TryParse($response.Headers["X-RateLimit-Reset"],[ref]$reset)
      $wait=[math]::Max(60,[math]::Min(900,$reset-[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()+5))
      Log "GitHub rate limit; backoff $wait seconds."
      Start-Sleep -Seconds $wait
    }
    throw (Redact $_.Exception.Message)
  }
}
function Docker([string[]]$DockerArgs,[int]$timeout=20) {
  if($env:DOCKER_HOST){throw "DOCKER_HOST is set; remote Docker endpoint refused."}
  $cmd=Get-Command docker -ErrorAction SilentlyContinue
  if(-not $cmd){throw "Docker CLI missing."}
  $ctx=& docker context show 2>$null
  if($LASTEXITCODE -ne 0 -or @("default","desktop-linux","desktop-windows") -notcontains $ctx.Trim()){throw "Unapproved Docker context."}
  $endpoint=& docker context inspect --format '{{.Endpoints.docker.Host}}' 2>$null
  if($LASTEXITCODE -ne 0 -or $endpoint.Trim() -notmatch "^(npipe://|unix:///)"){throw "Docker endpoint is not local."}
  $out=Join-Path $env:TEMP ("foresight-out-"+[guid]::NewGuid().ToString("N"))
  $err=Join-Path $env:TEMP ("foresight-err-"+[guid]::NewGuid().ToString("N"))
  $p=$null
  try {
    $quoted=@()
    foreach($a in $DockerArgs){$v=([string]$a).Replace('"','\"');if($v -match '\s'){$v='"'+$v+'"'};$quoted+=$v}
    $p=Start-Process -FilePath $cmd.Source -ArgumentList ($quoted -join " ") -PassThru -NoNewWindow -RedirectStandardOutput $out -RedirectStandardError $err
    if(-not $p.WaitForExit($timeout*1000)){try{$p.Kill()}catch{};throw "Docker command timeout."}
    $stdout=if(Test-Path $out){Get-Content $out -Raw}else{""}
    $stderr=if(Test-Path $err){Get-Content $err -Raw}else{""}
    if($p.ExitCode -ne 0){throw (Redact $stderr)}
    return [string]$stdout
  } finally {if($p){$p.Dispose()};Remove-Item $out,$err -Force -ErrorAction SilentlyContinue}
}
function DockerJson {
  param([string]$text)
  $items=@()
  foreach($line in ($text -split "\r?\n")){if($line){try{$items+=($line|ConvertFrom-Json)}catch{}}}
  return ,$items
}
function HostAudit {
  $versions=$null;$context=$null;$info=$null;$disk=$null;$containers=@();$stats=@()
  $errors=@()
  try{$versions=(Docker @('version','--format','{{.Client.Version}}|{{.Server.Version}}') 15).Trim()}catch{$errors += 'docker version: '+(Redact $_.Exception.Message)}
  try{$context=(Docker @('context','show') 10).Trim()}catch{$errors += 'docker context: '+(Redact $_.Exception.Message)}
  try{$info=(Docker @('info','--format','{{.ServerVersion}}|{{.Name}}|{{.NCPU}}|{{.MemTotal}}') 20).Trim()}catch{$info=Redact $_.Exception.Message;$errors += 'docker info: '+$info}
  try{$disk=(Docker @('system','df') 25).Trim()}catch{$disk=Redact $_.Exception.Message;$errors += 'docker system df: '+$disk}
  try{$raw=DockerJson (Docker @('ps','--all','--format','{{json .}}') 20);$containers=@($raw|Where-Object{$_.Names -match '(?i)hermes|foresight|pi-node|solohost|testnet2' -or $_.Image -match '(?i)hermes|foresight|pi-node|solohost'}|ForEach-Object{[pscustomobject]@{name=$_.Names;image=$_.Image;status=$_.Status;ports=$_.Ports}})}catch{$errors += 'docker ps: '+(Redact $_.Exception.Message)}
  try{$rawStats=DockerJson (Docker @('stats','--no-stream','--format','{{json .}}') 20);$stats=@($rawStats|Where-Object{$_.Name -match '(?i)hermes|foresight|pi-node|solohost|testnet2'}|ForEach-Object{[pscustomobject]@{name=$_.Name;cpu=$_.CPUPerc;memory=$_.MemUsage;memory_percent=$_.MemPerc}})}catch{$errors += 'docker stats: '+(Redact $_.Exception.Message)}
  $drive=Get-PSDrive -Name C -PSProvider FileSystem -ErrorAction SilentlyContinue
  return [pscustomobject]@{task='host_audit';observed_at_utc=(Get-Date).ToUniversalTime().ToString('o');context=$context;versions=$versions;engine_info=$info;containers=$containers;resource_usage=$stats;docker_system_df=$disk;windows_c_drive=if($drive){[pscustomobject]@{free_gb=[math]::Round($drive.Free/1GB,2);used_gb=[math]::Round($drive.Used/1GB,2)}}else{$null};partial=$errors.Count -gt 0;errors=$errors}
}
function HermesAudit {
  $containers=DockerJson (Docker @("ps","--all","--format","{{json .}}") 20)
  $items=@($containers|Where-Object{$_.Image -match "(?i)hermes|solohost"}|ForEach-Object{[pscustomobject]@{name=$_.Names;image=$_.Image;status=$_.Status;ports=$_.Ports}})
  $stats=DockerJson (Docker @("stats","--no-stream","--format","{{json .}}") 20)
  $usage=@($stats|Where-Object{$_.Name -match "(?i)hermes|solohost"}|ForEach-Object{[pscustomobject]@{name=$_.Name;cpu=$_.CPUPerc;memory=$_.MemUsage}})
  $ports=@(18787,18642,48292|ForEach-Object{$port=[int]$_;$c=New-Object System.Net.Sockets.TcpClient;$open=$false;try{$a=$c.BeginConnect("127.0.0.1",$port,$null,$null);$open=$a.AsyncWaitHandle.WaitOne(1000,$false)-and$c.Connected}catch{}finally{$c.Close()};[pscustomobject]@{port=$port;loopback_open=$open}})
  return [pscustomobject]@{task="hermes_audit";observed_at_utc=(Get-Date).ToUniversalTime().ToString("o");containers=$items;resource_usage=$usage;ports=$ports}
}
function PiDiagnostics {
  $all=DockerJson (Docker @("ps","--all","--format","{{json .}}") 20)
  $pi=@($all|Where-Object{$_.Names -match "(?i)testnet2|pi-network|pi-node" -or $_.Image -match "pinetwork/pi-node-docker"})
  $details=@()
  foreach($c in $pi){
    $id=($c.ID).Trim()
    if(-not $id){continue}
    $meta=Docker @("inspect","--format","{{.Config.Image}}|{{.State.Status}}|{{.State.ExitCode}}|{{.State.OOMKilled}}|{{.RestartCount}}|{{.State.StartedAt}}|{{.State.FinishedAt}}",$id) 10
    $mountText=Docker @("inspect","--format","{{range .Mounts}}{{.Type}};{{.Source}};{{.Destination}}|{{end}}",$id) 10
    $mounts=@()
    foreach($row in ($mountText -split "\|")){$p=$row.Split(";");if($p.Count -ge 3 -and $p[0]){$exists=$null;if($p[0] -eq "bind"){$exists=Test-Path -LiteralPath $p[1]};$mounts += [pscustomobject]@{type=$p[0];destination=$p[2];host_path_exists=$exists}}}
    $raw=Docker @("logs","--tail","200",$id) 15
    $selected=@($raw -split "\r?\n"|Where-Object{$_ -match "(?i)ERROR|FATAL|PANIC|invalid postgres state|quickstart|initdb|pg_upgrade|permission denied|no space|out of memory|vacuumdb|migration"}|Select-Object -Last 40|ForEach-Object{Redact $_})
    $details += [pscustomobject]@{name=$c.Names;image=$c.Image;status=$c.Status;inspect=$meta;mounts=$mounts;selected_logs=$selected}
  }
  return [pscustomobject]@{task="pi_network_diagnostics";observed_at_utc=(Get-Date).ToUniversalTime().ToString("o");containers=$details;warning="Read only. Pi Node and Stellar containers are never started, restarted, or modified."}
}
function BackupInventory {
  $roots=@((Join-Path $env:USERPROFILE "Downloads"),(Join-Path $env:USERPROFILE "Documents"),"C:\ServerAutomation")
  $ext=@(".backup",".dump",".sql",".tar",".gz",".zip")
  $files=@()
  foreach($root in $roots){if(Test-Path $root){try{$found=Get-ChildItem -LiteralPath $root -Recurse -File -ErrorAction SilentlyContinue|Where-Object{$ext -contains $_.Extension.ToLowerInvariant()}|Select-Object -First 30;foreach($f in $found){$files += [pscustomobject]@{folder=(Split-Path -Leaf $root);name=$f.Name;size_mb=[math]::Round($f.Length/1MB,2);modified_utc=$f.LastWriteTimeUtc.ToString("o")}}}catch{}}}
  return [pscustomobject]@{task="backup_inventory";files=@($files|Sort-Object modified_utc -Descending|Select-Object -First 50);note="File names, sizes and times only; contents were not opened."}
}
function RestartHermesWebUi([string]$confirm) {
  if($confirm -ne "RESTART_HERMES_WEBUI"){throw "Explicit confirmation required."}
  $all=DockerJson (Docker @("ps","--all","--format","{{json .}}") 20)
  $matches=@($all|Where-Object{$_.Names -match "(?i)hermes-webui" -and $_.Image -eq "ghcr.io/nesquena/hermes-webui:0.52.458"})
  if($matches.Count -ne 1){throw "Expected exactly one known Hermes WebUI container; found $($matches.Count)."}
  $id=$matches[0].ID
  $result=Docker @("restart","--time","10",$id) 30
  Start-Sleep -Seconds 3
  $status=Docker @("ps","--filter",("id="+$id),"--format","{{.Names}}|{{.Status}}|{{.Ports}}") 10
  return [pscustomobject]@{task="restart_hermes_webui";container=$matches[0].Names;image=$matches[0].Image;result=$result.Trim();status=$status.Trim()}
}
function AgentVersionStatus {
  $manifestRef="main"
  try {
    $response=Gh "GET" ("/repos/"+$Repo+"/contents/remote-agent/agent-version.json?ref=main")
  } catch {
    $manifestRef="feature/phone-controlled-home-agent"
    $response=Gh "GET" ("/repos/"+$Repo+"/contents/remote-agent/agent-version.json?ref=feature/phone-controlled-home-agent")
  }
  $bytes=[Convert]::FromBase64String(($response.content -replace "\s",""))
  $remote=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json
  $local=Get-Content (Join-Path $Root "agent-version.json") -Raw|ConvertFrom-Json
  return [pscustomobject]@{task="check_agent_update";local_version=$local.version;remote_version=$remote.version;manifest_ref=$manifestRef;update_available=($remote.version -ne $local.version);policy="Review and install updates manually; no remote code is executed automatically."}
}
function RunTask([object]$p) {
  switch([string]$p.task){
    "host_audit"{return HostAudit}
    "hermes_audit"{return HermesAudit}
    "pi_network_diagnostics"{return PiDiagnostics}
    "backup_inventory"{return BackupInventory}
    "check_agent_update"{return AgentVersionStatus}
    "restart_hermes_webui"{return RestartHermesWebUi ([string]$p.confirm)}
    "restart_pi_network"{throw "Permanently blocked: Pi Network and Stellar cannot be remotely restarted."}
    "docker_compose_up"{throw "Permanently blocked."}
    "docker_compose_down"{throw "Permanently blocked."}
    "docker_prune"{throw "Permanently blocked."}
    "docker_volume_rm"{throw "Permanently blocked."}
    "arbitrary_shell"{throw "Permanently blocked."}
    default{throw "Unknown task; no command executed."}
  }
}
function LoadState {
  if(-not(Test-Path $StatePath)){return [pscustomobject]@{processed=@();running=$null;utc_day=(Get-Date).ToUniversalTime().ToString("yyyy-MM-dd");daily_count=0}}
  try{return Get-Content $StatePath -Raw|ConvertFrom-Json}catch{throw "State file unreadable; refusing to avoid command replay."}
}
function SaveState([object]$s) {
  $tmp=$StatePath+".tmp"
  $s|ConvertTo-Json -Depth 8|Set-Content -LiteralPath $tmp -Encoding UTF8
  Move-Item -LiteralPath $tmp -Destination $StatePath -Force
}
function CommentIssue([int]$number,[string]$text) {
  $body=@{body=$text}
  $null=Gh "POST" ("/repos/"+$Repo+"/issues/"+$number+"/comments") $body
}
function CloseIssue([int]$number) {
  $null=Gh "PATCH" ("/repos/"+$Repo+"/issues/"+$number) @{state="closed";state_reason="completed"}
}
function ProcessIssue([object]$issue,[object]$state,[object]$config) {
  if($issue.pull_request -or $issue.user.login -ne $Owner -or $issue.title -notmatch "^\[REMOTE-OPS\]"){return}
  if(@($state.processed|ForEach-Object{[string]$_}) -contains [string]$issue.id){return}
  try{$p=$issue.body|ConvertFrom-Json}catch{CommentIssue $issue.number "Rejected: invalid JSON. No command executed.";CloseIssue $issue.number;$state.processed += [string]$issue.id;SaveState $state;return}
  $ok=($p.protocol -eq $Protocol)-and($p.device_id -eq $config.device_id)-and($p.requested_by -eq $Owner)-and($p.request_id -match "^[A-Fa-f0-9-]{36}$")-and($p.expires_at_utc -is [string])
  if(-not $ok){CommentIssue $issue.number "Rejected: protocol/device/owner/request ID validation failed. No command executed.";CloseIssue $issue.number;$state.processed += [string]$issue.id;SaveState $state;return}
  try{$expiry=[DateTimeOffset]::Parse($p.expires_at_utc).ToUniversalTime();if($expiry -lt [DateTimeOffset]::UtcNow -or $expiry -gt [DateTimeOffset]::UtcNow.AddMinutes(15)){throw "expiry outside window"}}catch{CommentIssue $issue.number "Rejected: request expired or invalid. No command executed.";CloseIssue $issue.number;$state.processed += [string]$issue.id;SaveState $state;return}
  $today=(Get-Date).ToUniversalTime().ToString("yyyy-MM-dd")
  if($state.utc_day -ne $today){$state.utc_day=$today;$state.daily_count=0}
  if([int]$state.daily_count -ge 20){CommentIssue $issue.number "Daily limit of 20 commands reached. No command executed.";CloseIssue $issue.number;$state.processed += [string]$issue.id;SaveState $state;return}
  $state.running=[pscustomobject]@{issue_id=[string]$issue.id;issue_number=[int]$issue.number;task=[string]$p.task}
  SaveState $state
  try{
    $result=RunTask $p
    $json=$result|ConvertTo-Json -Depth 8
    if($json.Length -gt 7000){$json=$json.Substring(0,7000)+" [TRUNCATED]"}
    $nl=[Environment]::NewLine
    $comment="Foresight Home Agent result"+$nl+"Device: "+$config.device_id+$nl+"Agent: 0.1.0"+$nl+"Completed UTC: "+(Get-Date).ToUniversalTime().ToString("o")+$nl+$nl+$json
    CommentIssue $issue.number $comment
    CloseIssue $issue.number
  }catch{
    try{CommentIssue $issue.number ("Task failed; no fallback was run. "+(Redact $_.Exception.Message));CloseIssue $issue.number}catch{}
  }
  $state.daily_count=[int]$state.daily_count+1
  $state.processed += [string]$issue.id
  if(@($state.processed).Count -gt 500){$state.processed=@($state.processed|Select-Object -Last 500)}
  $state.running=$null
  SaveState $state
}
function Poll {
  $config=Get-Content $ConfigPath -Raw|ConvertFrom-Json
  $state=LoadState
  if($state.running){
    try{CommentIssue ([int]$state.running.issue_number) "Previous process ended mid-task. It was not replayed automatically; inspect device state first.";CloseIssue ([int]$state.running.issue_number)}catch{}
    $state.processed += [string]$state.running.issue_id
    $state.running=$null
    SaveState $state
  }
  $issues=Gh "GET" ("/repos/"+$Repo+"/issues?state=open&per_page=100&sort=created&direction=asc")
  foreach($i in $issues){if($i.pull_request -or $i.title -notmatch "^\[REMOTE-OPS\]" -or $i.user.login -ne $Owner){continue};if(@($state.processed|ForEach-Object{[string]$_}) -contains [string]$i.id){continue};ProcessIssue $i $state $config;break}
}
function StartAgent {
  $mutex=New-Object System.Threading.Mutex($false,"Local\ForesightHomeRemoteAgent")
  $owns=$false
  try{
    try{$owns=$mutex.WaitOne(0,$false)}catch{$owns=$false}
    if(-not $owns){return}
    $config=Get-Content $ConfigPath -Raw|ConvertFrom-Json
    if($config.owner -ne $Owner -or $config.repository -ne $Repo){throw "Configuration mismatch."}
    InitToken
    $repoInfo=Gh "GET" ("/repos/"+$Repo)
    if(-not $repoInfo.private -or $repoInfo.full_name -ne $Repo){throw "Private repository not verified."}
    Log "Agent started; polling once per minute; maximum 20 tasks per UTC day."
    do{try{Poll}catch{Log ("Poll error: "+(Redact $_.Exception.Message))};if(-not $Loop){break};Start-Sleep -Seconds 60}while($true)
  }finally{if($owns){try{$mutex.ReleaseMutex()}catch{}};$mutex.Dispose()}
}
if($ValidateOnly){
  $tokens=$null;$errors=$null
  [System.Management.Automation.Language.Parser]::ParseFile($MyInvocation.MyCommand.Path,[ref]$tokens,[ref]$errors)|Out-Null
  if($errors.Count -gt 0){$errors|ForEach-Object{Write-Error $_.Message};exit 1}
  Write-Output "PowerShell syntax validation passed."
  exit 0
}
if(-not $Loop -and -not $Once){Write-Output "Use -Once or -Loop.";exit 0}
StartAgent
