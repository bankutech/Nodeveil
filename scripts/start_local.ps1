param(
  [int]$Port = 8000
)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

if (-not (Test-Path ".venv\Scripts\python.exe")) {
  throw "Python venv not found. Run: uv venv .venv --python 3.12 && uv pip install --python .venv\Scripts\python.exe -e .[dev]"
}
if (-not (Test-Path "apps\web\dist\index.html")) {
  Write-Host "[Nodeveil] Building local web assets..."
  Set-Location "$Root\apps\web"
  pnpm build
  Set-Location $Root
}

Write-Host "[Nodeveil] Starting local loopback observatory at http://127.0.0.1:$Port"
& "$Root\.venv\Scripts\python.exe" -m uvicorn services.api.main:app --host 127.0.0.1 --port $Port
