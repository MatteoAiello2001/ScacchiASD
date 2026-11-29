# Avvia l'ambiente di DEV: backend e frontend, ciascuno in una propria finestra PowerShell.
# Entrambi si ricaricano da soli quando cambia il codice (dotnet watch / ng serve):
# si accendono una volta e restano accesi. Per fermarli: stop-dev.ps1.
# Il frontend parte solo quando il backend risponde; se uno dei due e' gia' acceso non viene riavviato.
#
# Uso (da PowerShell, nella radice del progetto):
#   powershell -ExecutionPolicy Bypass -File .\startup-dev.ps1
#     apre le finestre e, a fine avvio, il browser su http://localhost:4201
#   powershell -ExecutionPolicy Bypass -File .\startup-dev.ps1 -Automatico
#     modalita' usata dall'avvio automatico al login (avvio-automatico-dev.ps1):
#     finestre ridotte a icona, niente browser, registro in %TEMP%\scacchiasd-dev-avvio.log
#
# Non serve essere amministratori.

param([switch]$Automatico)

$ErrorActionPreference = 'Stop'

$backend  = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'frontend'
$portaBackend  = 7244
$portaFrontend = 4201
$finestra = if ($Automatico) { 'Minimized' } else { 'Normal' }

if ($Automatico) {
  Start-Transcript -Path (Join-Path $env:TEMP 'scacchiasd-dev-avvio.log') -Force | Out-Null
}

function Porta-Aperta([int]$porta) {
  $client = New-Object System.Net.Sockets.TcpClient
  try { $client.Connect('localhost', $porta); return $true }
  catch { return $false }
  finally { $client.Dispose() }
}

# True appena la porta accetta connessioni, false se non succede entro $secondi.
function Attendi-Porta([int]$porta, [int]$secondi) {
  $scadenza = (Get-Date).AddSeconds($secondi)
  while ((Get-Date) -lt $scadenza) {
    if (Porta-Aperta $porta) { return $true }
    Start-Sleep -Seconds 1
  }
  return $false
}

function Fine([int]$codice) {
  if ($Automatico) { Stop-Transcript | Out-Null }
  exit $codice
}

# ---------------------------------------------------------------- backend
if (Porta-Aperta $portaBackend) {
  Write-Host "Backend gia' acceso (https://localhost:$portaBackend)." -ForegroundColor Green
}
else {
  Write-Host "Avvio backend (https://localhost:$portaBackend), con ricaricamento automatico..." -ForegroundColor Cyan
  # RESTART_ON_RUDE_EDIT: se una modifica non si puo' applicare al volo, dotnet watch riavvia da solo senza chiedere.
  Start-Process powershell -WindowStyle $finestra -WorkingDirectory $backend -ArgumentList @(
    '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command',
    "`$Host.UI.RawUI.WindowTitle = 'ScacchiASD DEV - backend'; `$env:DOTNET_WATCH_RESTART_ON_RUDE_EDIT = '1'; `$env:DOTNET_WATCH_SUPPRESS_LAUNCH_BROWSER = '1'; dotnet watch run --project ScacchiASD.Api --launch-profile Development"
  )

  # La prima compilazione puo' essere lenta (al login anche di piu'): aspetto fino a 5 minuti.
  Write-Host 'Aspetto che il backend sia pronto...' -ForegroundColor Cyan
  if (-not (Attendi-Porta $portaBackend 300)) {
    Write-Host 'Il backend non risponde: guarda la finestra "ScacchiASD DEV - backend". Il frontend non viene avviato.' -ForegroundColor Red
    Fine 1
  }
  Write-Host 'Backend pronto.' -ForegroundColor Green
}

# ---------------------------------------------------------------- frontend
if (Porta-Aperta $portaFrontend) {
  Write-Host "Frontend gia' acceso (http://localhost:$portaFrontend)." -ForegroundColor Green
}
else {
  if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
    Write-Host 'Prima volta: installo le dipendenze del frontend...' -ForegroundColor Cyan
    Push-Location $frontend
    try {
      npm install
      if ($LASTEXITCODE -ne 0) { throw 'npm install fallito' }
    }
    finally { Pop-Location }
  }

  Write-Host "Avvio frontend (http://localhost:$portaFrontend)..." -ForegroundColor Cyan
  Start-Process powershell -WindowStyle $finestra -WorkingDirectory $frontend -ArgumentList @(
    '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command',
    "`$Host.UI.RawUI.WindowTitle = 'ScacchiASD DEV - frontend'; npm start"
  )

  Write-Host 'Aspetto che il frontend sia pronto...' -ForegroundColor Cyan
  if (-not (Attendi-Porta $portaFrontend 180)) {
    Write-Host 'Il frontend non risponde ancora: guarda la finestra "ScacchiASD DEV - frontend".' -ForegroundColor Red
    Fine 1
  }
}

Write-Host "Pronto: http://localhost:$portaFrontend" -ForegroundColor Green
if (-not $Automatico) { Start-Process "http://localhost:$portaFrontend" }
Fine 0
