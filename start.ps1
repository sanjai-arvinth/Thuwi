<#
.SYNOPSIS
  Start Thuwi and open it in your browser.

.DESCRIPTION
  Default: makes sure Docker is running (launches Docker Desktop if needed), builds the
  image when the code changed, starts the container, waits until it's healthy and opens
  http://localhost:3000. Your data lives in the `thuwi-data` Docker volume; compressed
  backups are written to .\backups (or THUWI_BACKUP_DIR from .env).

  Public via Cloudflare Tunnel (README -> Host from your laptop), either:
    - cloudflared installed here + a named tunnel (~/.cloudflared/config.yml): runs
      "cloudflared tunnel run thuwi" in the background (CLOUDFLARE_TUNNEL_NAME to change), or
    - CLOUDFLARE_TUNNEL_TOKEN in .env: runs cloudflared as a Docker container instead.

.EXAMPLE
  .\start.ps1             # start (rebuilds only what changed) and open the browser
  .\start.ps1 -Fast       # start without rebuilding
  .\start.ps1 -Stop       # stop - takes a final backup on the way down
  .\start.ps1 -Backup     # take a backup right now
  .\start.ps1 -Status     # is it running? where are the backups?
  .\start.ps1 -Logs       # follow the server logs
  .\start.ps1 -Dev        # run without Docker (npm run dev, hot reload)
  .\start.ps1 -NoTunnel   # start without the Cloudflare Tunnel (local only)
#>
param(
  [switch]$Fast,
  [switch]$Stop,
  [switch]$Backup,
  [switch]$Status,
  [switch]$Logs,
  [switch]$Dev,
  [switch]$NoBrowser,
  [switch]$NoTunnel
)

# Native tools write progress to stderr; check exit codes instead of letting PowerShell throw.
$ErrorActionPreference = "Continue"
Set-Location -LiteralPath $PSScriptRoot

function Read-DotEnv([string]$key, [string]$default) {
  $value = [Environment]::GetEnvironmentVariable($key)
  if ($value) { return $value }
  if (Test-Path ".env") {
    foreach ($line in Get-Content ".env") {
      if ($line -match "^\s*$key\s*=\s*(.*)\s*$") {
        $v = $Matches[1].Trim('"', "'")
        if ($v) { return $v }
      }
    }
  }
  return $default
}

$port = Read-DotEnv "THUWI_PORT" "3000"
$url = "http://localhost:$port"
$backupDir = Read-DotEnv "THUWI_BACKUP_DIR" ".\backups"

# Public through a Cloudflare Tunnel? Then every compose command includes the tunnel overlay.
$tunnel = Read-DotEnv "CLOUDFLARE_TUNNEL_TOKEN" ""
$domain = Read-DotEnv "THUWI_DOMAIN" ""
if ($tunnel) {
  $env:COMPOSE_PATH_SEPARATOR = ";"
  $env:COMPOSE_FILE = "docker-compose.yml;deploy\docker-compose.tunnel.yml"
}

# --- Cloudflare Tunnel run by cloudflared installed on this computer ---
$tunnelName = Read-DotEnv "CLOUDFLARE_TUNNEL_NAME" "thuwi"
$cfConfig = Join-Path $env:USERPROFILE ".cloudflared\config.yml"
$cfLog = Join-Path $PSScriptRoot "logs\cloudflared.log"
$cfPidFile = Join-Path $PSScriptRoot "logs\cloudflared.pid"

function Find-Cloudflared {
  $c = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  foreach ($p in @("${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe")) {
    if (Test-Path $p) { return $p }
  }
  return $null
}

# The public hostname: THUWI_DOMAIN, else the first hostname in cloudflared's config.yml.
function Get-PublicHost {
  if ($domain) { return $domain }
  if (Test-Path $cfConfig) {
    foreach ($line in Get-Content $cfConfig) { if ($line -match "hostname:\s*(\S+)") { return $Matches[1] } }
  }
  return $null
}

# The cloudflared this script started (tracked by PID file), or $null.
function Get-OurTunnel {
  if (-not (Test-Path $cfPidFile)) { return $null }
  $id = (Get-Content $cfPidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if (-not $id) { return $null }
  $p = Get-Process -Id ([int]$id) -ErrorAction SilentlyContinue
  if ($p -and $p.ProcessName -eq "cloudflared") { return $p }
  return $null
}

# Any other cloudflared running this tunnel (e.g. one you started by hand in a terminal).
function Get-OtherTunnels {
  $ours = Get-OurTunnel
  Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match "tunnel" -and $_.CommandLine -match "run\s+$tunnelName(\s|$)" -and (-not $ours -or $_.ProcessId -ne $ours.Id) }
}

function Stop-OurTunnel {
  $p = Get-OurTunnel
  if ($p) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; Say "Tunnel stopped (thuwi is no longer public from this script)." }
  Remove-Item $cfPidFile -ErrorAction SilentlyContinue
}

function Start-HostTunnel {
  $exe = Find-Cloudflared
  if (-not $exe -or -not (Test-Path $cfConfig)) { return }   # no local tunnel set up: stay local-only
  $publicHost = Get-PublicHost

  # Never go public while anyone could claim the first account.
  try { $st = Invoke-RestMethod -Uri "$url/api/auth/status" -TimeoutSec 5 } catch { $st = $null }
  if ($st -and -not $st.hasAccounts -and $st.signupAllowed) {
    Stop-OurTunnel
    Say "Tunnel NOT started: there's no account yet and sign-up is open, so a stranger could claim Thuwi." Yellow
    Say "Create your account at $url first, then run .\start.ps1 again." Yellow
    return
  }

  if (Get-OurTunnel) {
    Say "Tunnel already running -> https://$publicHost" Green
  } else {
    New-Item -ItemType Directory -Force -Path (Split-Path $cfLog) | Out-Null
    Remove-Item $cfLog -ErrorAction SilentlyContinue
    Step "Starting Cloudflare Tunnel '$tunnelName'..."
    $p = Start-Process -FilePath $exe -ArgumentList @("tunnel", "--no-autoupdate", "--logfile", "`"$cfLog`"", "run", $tunnelName) -WindowStyle Hidden -PassThru
    Set-Content -Path $cfPidFile -Value $p.Id
    $ok = $false
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Seconds 1
      if ($p.HasExited) { break }
      if ((Test-Path $cfLog) -and (Select-String -Path $cfLog -Pattern "Registered tunnel connection" -Quiet)) { $ok = $true; break }
    }
    if ($ok) { Say "Public -> https://$publicHost (Cloudflare Tunnel '$tunnelName')" Green }
    elseif ($p.HasExited) { Remove-Item $cfPidFile -ErrorAction SilentlyContinue; Say "cloudflared exited. See logs\cloudflared.log" Red; return }
    else { Say "Tunnel is starting but hasn't connected yet. Check logs\cloudflared.log" Yellow }
  }
  if (Get-OtherTunnels) { Say "Another cloudflared is also running this tunnel (started by hand). Both serve the same site; you can close that one." }
  if ($st -and $st.signupAllowed) {
    Say "Sign-up is OPEN to the internet. Set ALLOW_SIGNUP=false in .env and run .\start.ps1 again." Yellow
  }
}

function Say([string]$msg, [string]$color = "Gray") { Write-Host "  $msg" -ForegroundColor $color }
function Step([string]$msg) { Write-Host "> $msg" -ForegroundColor Cyan }

function Wait-Url([int]$seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri "$url/login" -UseBasicParsing -TimeoutSec 3
      if ($r.StatusCode -eq 200) { return $true }
    } catch { }
    Start-Sleep -Milliseconds 800
  }
  return $false
}

function Test-Docker {
  docker info *> $null
  return ($LASTEXITCODE -eq 0)
}

function Start-DockerDesktop {
  if (Test-Docker) { return $true }
  $exe = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
  if (-not (Test-Path $exe)) {
    Say "Docker isn't running and Docker Desktop wasn't found. Install it, or run: .\start.ps1 -Dev" Yellow
    return $false
  }
  Step "Starting Docker Desktop..."
  Start-Process -FilePath $exe | Out-Null
  $deadline = (Get-Date).AddSeconds(150)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 3
    if (Test-Docker) { Say "Docker is up." Green; return $true }
  }
  Say "Docker didn't start within 2.5 minutes. Open Docker Desktop and try again." Yellow
  return $false
}

function Invoke-Backup {
  # Every account's data is private behind its login, so instead of calling the API we
  # restart the container: on the way down Thuwi snapshots every account (and pushes to
  # the cloud if configured). Takes ~10 seconds.
  docker compose restart thuwi | Out-Null
  if ($LASTEXITCODE -ne 0) { Say "Couldn't restart Thuwi - is it running? (.\start.ps1 -Status)" Yellow; return }
  $last = Get-ChildItem $backupDir -Recurse -Filter "thuwi-*-shutdown.db.gz" -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -gt (Get-Date).AddMinutes(-2) }
  if ($last) {
    foreach ($f in $last) { Say "Saved $($f.Directory.Name)\$($f.Name) ($([math]::Round($f.Length / 1KB, 1)) KB)" Green }
  } else {
    Say "Restarted. Nothing new to save, or no accounts yet." Green
  }
}

Write-Host ""
Write-Host "  Thuwi" -ForegroundColor White
Write-Host ""

if ($Dev) {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say "Node.js isn't installed (https://nodejs.org)." Yellow; exit 1 }
  if (-not (Test-Path "node_modules")) { Step "Installing dependencies..."; npm install; if ($LASTEXITCODE -ne 0) { exit 1 } }
  if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
  if (-not $NoBrowser) {
    # Open the browser as soon as the dev server answers.
    Start-Job -ScriptBlock {
      param($u)
      for ($i = 0; $i -lt 120; $i++) {
        try { if ((Invoke-WebRequest -Uri "$u/login" -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200) { Start-Process $u; break } } catch { }
        Start-Sleep -Seconds 1
      }
    } -ArgumentList $url | Out-Null
  }
  Step "Dev server on $url (Ctrl+C to stop)"
  npm run dev
  exit $LASTEXITCODE
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Say "Docker isn't installed. Install Docker Desktop, or run without Docker: .\start.ps1 -Dev" Yellow
  exit 1
}

if ($Logs) { docker compose logs -f --tail 100 thuwi; exit 0 }
if ($Backup) { Step "Backing up..."; Invoke-Backup; exit 0 }

if ($Stop) {
  if (-not (Test-Docker)) { Say "Docker isn't running - nothing to stop."; exit 0 }
  Step "Stopping (a final backup is taken on the way down)..."
  Stop-OurTunnel
  docker compose stop
  Say "Stopped. Your data is safe in the thuwi-data volume and $backupDir." Green
  exit 0
}

if ($Status) {
  if (-not (Test-Docker)) { Say "Docker isn't running."; exit 0 }
  docker compose ps
  $t = Get-OurTunnel
  if ($t) { Say "Tunnel '$tunnelName' running (pid $($t.Id)) -> https://$(Get-PublicHost)" Green }
  elseif (Get-OtherTunnels) { Say "Tunnel '$tunnelName' running (started outside this script)" }
  else { Say "Tunnel: not running" }
  if (Test-Path $backupDir) {
    $last = Get-ChildItem $backupDir -Recurse -Filter "thuwi-*.db.gz" | Sort-Object LastWriteTime -Descending | Select-Object -First 3
    Say ""
    Say "Latest backups in ${backupDir}:"
    foreach ($f in $last) { Say ("  {0}  {1,8:N1} KB" -f $f.Name, ($f.Length / 1KB)) }
  }
  exit 0
}

if (-not (Start-DockerDesktop)) { exit 1 }
if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir | Out-Null }

if ($Fast) {
  Step "Starting..."
  docker compose up -d
} else {
  Step "Building & starting (only changed layers rebuild)..."
  docker compose up -d --build
}
if ($LASTEXITCODE -ne 0) { Say "docker compose failed - see the output above." Red; exit 1 }

Step "Waiting for Thuwi to be ready..."
if (Wait-Url 120) {
  Say "Ready -> $url" Green
  if (-not $tunnel -and -not $NoTunnel) { Start-HostTunnel }
  elseif ($NoTunnel) { Stop-OurTunnel }
  if ($tunnel) {
    if ($domain) { Say "Public -> https://$domain (through the Cloudflare Tunnel)" Green }
    else { Say "Tunnel is on. Set THUWI_DOMAIN in .env to print the public address here." }
    if ((Read-DotEnv "ALLOW_SIGNUP" "true") -ne "false") {
      Say "Sign-up is OPEN to the internet. After creating your account set ALLOW_SIGNUP=false in .env and run .\start.ps1 again." Yellow
    }
  }
  Say "Backups: $backupDir   |   stop with .\start.ps1 -Stop"
  if (-not $NoBrowser) { Start-Process $url }
} else {
  Say "Thuwi didn't answer within 2 minutes. Check the logs: .\start.ps1 -Logs" Yellow
  exit 1
}
