# Ambiente di DEV: backend (https://localhost:7244) e frontend (http://localhost:4201).
# Entrambi si ricaricano da soli quando cambia il codice (dotnet watch / ng serve):
# si accendono una volta e restano accesi. Per fermarli: stop-dev.ps1.
# Se backend o frontend sono gia' accesi non vengono riavviati.
#
# Uso (da PowerShell, nella radice del progetto; non serve essere amministratori):
#   .\startup-dev.ps1                          accende il dev con due finestre visibili e apre il browser
#   .\startup-dev.ps1 -Automatico              accende il dev nascosto, senza finestre ne' browser,
#                                              con i log in C:\All\Logs\ScacchiASD (usato al login)
#   .\startup-dev.ps1 -AttivaAvvioAutomatico   crea l'attivita' dell'Utilita' di pianificazione
#                                              \All\ScacchiASD\ScacchiASD DEV: al login lancia -Automatico
#   .\startup-dev.ps1 -TogliAvvioAutomatico    toglie quell'attivita'
# (da cmd: powershell -ExecutionPolicy Bypass -File .\startup-dev.ps1 [opzione])

param(
  [switch]$Automatico,
  [switch]$AttivaAvvioAutomatico,
  [switch]$TogliAvvioAutomatico
)

$ErrorActionPreference = 'Stop'

$backend  = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'frontend'
$portaBackend  = 7244
$portaFrontend = 4201
$cartellaLog   = 'C:\All\Logs\ScacchiASD'
$attivitaCartella = '\All\ScacchiASD\'   # tutte le attivita' personali stanno sotto \All\
$attivitaNome     = 'ScacchiASD DEV'

# ---------------------------------------------------------------- avvio automatico al login
if ($AttivaAvvioAutomatico -or $TogliAvvioAutomatico) {
  Unregister-ScheduledTask -TaskPath $attivitaCartella -TaskName $attivitaNome -Confirm:$false -ErrorAction SilentlyContinue
  if ($TogliAvvioAutomatico) {
    Write-Host 'Avvio automatico del dev tolto.' -ForegroundColor Green
    exit
  }
  $utente = "$env:USERDOMAIN\$env:USERNAME"
  # conhost --headless: avvia PowerShell senza nessuna finestra. Senza, su Windows 11 il terminale
  # predefinito (Windows Terminal) ignora -WindowStyle Hidden e mostra una finestra al login.
  $azione = New-ScheduledTaskAction -Execute 'conhost.exe' -WorkingDirectory $PSScriptRoot `
    -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`" -Automatico"
  $attivazione = New-ScheduledTaskTrigger -AtLogOn -User $utente
  $attivazione.Delay = 'PT30S'   # 30 secondi dopo il login, per non rallentare l'accesso
  $impostazioni = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
  $chi = New-ScheduledTaskPrincipal -UserId $utente -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskPath $attivitaCartella -TaskName $attivitaNome -Action $azione -Trigger $attivazione `
    -Settings $impostazioni -Principal $chi -Force `
    -Description 'Accende backend e frontend di ScacchiASD in sviluppo al login (startup-dev.ps1 -Automatico).' | Out-Null
  Write-Host "Avvio automatico del dev attivo: al prossimo login http://localhost:$portaFrontend parte da solo." -ForegroundColor Green
  exit
}

# ---------------------------------------------------------------- funzioni
if ($Automatico) {
  New-Item -ItemType Directory -Force -Path $cartellaLog | Out-Null
  Start-Transcript -Path (Join-Path $cartellaLog 'avvio.log') -Force | Out-Null
}

# Prova sia 127.0.0.1 (IPv4) sia ::1 (IPv6): il frontend (ng serve) ascolta solo su ::1, il backend
# su tutti e due. Il TcpClient di Windows PowerShell senza parametri prova solo IPv4: con quello il
# frontend acceso sembrava spento e l'avvio aspettava 3 minuti per poi scrivere un errore falso.
# Prima ::1, dove ascoltano tutti e due: un indirizzo dove nessuno ascolta fa perdere ~2 secondi.
# Tutto dentro il try: su un PC con IPv6 spento anche creare il collegamento puo' dare errore.
function Porta-Aperta([int]$porta) {
  foreach ($indirizzo in [System.Net.IPAddress]::IPv6Loopback, [System.Net.IPAddress]::Loopback) {
    $client = $null
    try {
      $client = New-Object System.Net.Sockets.TcpClient($indirizzo.AddressFamily)
      $client.Connect($indirizzo, $porta)
      return $true
    }
    catch { }
    finally { if ($client) { $client.Dispose() } }
  }
  return $false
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

# Avvia un comando: in una finestra visibile, oppure (con -Automatico) nascosto con l'uscita nel log.
# Il titolo "ScacchiASD DEV - ..." finisce nella riga di comando: stop-dev.ps1 lo usa per trovarlo.
function Avvia([string]$titolo, [string]$cartella, [string[]]$variabili, [string]$comando, [string]$log) {
  if ($Automatico) {
    $impostaVariabili = ($variabili | ForEach-Object { "set `"$_`"&& " }) -join ''
    Start-Process cmd.exe -WindowStyle Hidden -WorkingDirectory $cartella -ArgumentList @(
      '/c', "title $titolo&& $impostaVariabili$comando > `"$log`" 2>&1"
    )
  }
  else {
    $impostaVariabili = ($variabili | ForEach-Object { $n, $v = $_ -split '=', 2; "`$env:$n = '$v'; " }) -join ''
    Start-Process powershell -WorkingDirectory $cartella -ArgumentList @(
      '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command',
      "`$Host.UI.RawUI.WindowTitle = '$titolo'; $impostaVariabili$comando"
    )
  }
}

# ---------------------------------------------------------------- backend
if (Porta-Aperta $portaBackend) {
  Write-Host "Backend gia' acceso (https://localhost:$portaBackend)." -ForegroundColor Green
}
else {
  Write-Host "Avvio backend (https://localhost:$portaBackend), con ricaricamento automatico..." -ForegroundColor Cyan
  # RESTART_ON_RUDE_EDIT: se una modifica non si puo' applicare al volo, dotnet watch riavvia da solo senza chiedere.
  Avvia 'ScacchiASD DEV - backend' $backend @('DOTNET_WATCH_RESTART_ON_RUDE_EDIT=1', 'DOTNET_WATCH_SUPPRESS_LAUNCH_BROWSER=1') `
    'dotnet watch run --project ScacchiASD.Api --launch-profile Development' (Join-Path $cartellaLog 'backend.log')

  # La prima compilazione puo' essere lenta (al login anche di piu'): aspetto fino a 5 minuti.
  Write-Host 'Aspetto che il backend sia pronto...' -ForegroundColor Cyan
  if (-not (Attendi-Porta $portaBackend 300)) {
    Write-Host "Il backend non risponde: guarda la finestra del backend o $cartellaLog\backend.log. Il frontend non viene avviato." -ForegroundColor Red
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
  # NO_COLOR: nel log niente codici di colore illeggibili.
  Avvia 'ScacchiASD DEV - frontend' $frontend @('NO_COLOR=1') 'npm start' (Join-Path $cartellaLog 'frontend.log')

  Write-Host 'Aspetto che il frontend sia pronto...' -ForegroundColor Cyan
  if (-not (Attendi-Porta $portaFrontend 180)) {
    Write-Host "Il frontend non risponde ancora: guarda la finestra del frontend o $cartellaLog\frontend.log." -ForegroundColor Red
    Fine 1
  }
}

Write-Host "Pronto: http://localhost:$portaFrontend" -ForegroundColor Green
if (-not $Automatico) { Start-Process "http://localhost:$portaFrontend" }
Fine 0
