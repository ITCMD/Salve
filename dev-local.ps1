# ── Salve dev helper for cloud-synced folders ──────────────────────────────
# Google Drive (and similar) virtual drives can't handle npm's node_modules.
# This script mirrors the project to a real local disk, installs deps there,
# and runs whatever npm script you ask for. Your edits stay here on G:; just
# re-run the script to sync + relaunch.
#
#   ./dev-local.ps1              # sync + install + run dev servers
#   ./dev-local.ps1 build        # sync + install + production build
#   ./dev-local.ps1 start        # sync + run the production server
#   ./dev-local.ps1 smoke        # sync + run the API smoke test
#   ./dev-local.ps1 sync         # just sync
#
param([string]$Task = 'dev')

$src = $PSScriptRoot
$dest = Join-Path $env:LOCALAPPDATA 'Salve-dev'

Write-Host "Syncing $src -> $dest" -ForegroundColor DarkGray
# /FFT: Google Drive reports imprecise timestamps; without it fresh edits are
# sometimes skipped as "unchanged".
robocopy $src $dest /MIR /FFT /XD node_modules dist data .git /XF *.log /NFL /NDL /NJH /NJS | Out-Null
if ($LASTEXITCODE -ge 8) { Write-Error "robocopy failed ($LASTEXITCODE)"; exit 1 }

Set-Location $dest
if (-not (Test-Path (Join-Path $dest 'node_modules'))) {
  Write-Host 'Installing dependencies (first run)…' -ForegroundColor DarkGray
  npm install --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

switch ($Task) {
  'sync' { Write-Host 'Synced.' }
  default { npm run $Task }
}
