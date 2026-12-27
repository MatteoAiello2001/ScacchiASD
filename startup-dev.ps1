# Ambiente di DEV: backend (https://localhost:7244) e frontend (http://localhost:4201).
# Entrambi si ricaricano da soli quando cambia il codice (dotnet watch / ng serve):
# si accendono una volta e restano accesi. Per fermarli: stop-dev.ps1.
# Se backend o frontend sono gia' accesi non vengono riavviati.
#
# Uso (da PowerShell, nella radice del progetto; non serve essere amministratori):
#   .\startup-dev.ps1                          accende il dev con due finestre visibili e apre il browser
#   .\startup-dev.ps1 -Automatico              accende il dev nascosto, senza finestre ne' browser,
#                                              con i log in C:\All\Logs\ScacchiASD (usato al login)
#                                              e, se si puo', prima scarica le novita' di main da GitHub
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

# True se il computer riesce a collegarsi a GitHub. Subito dopo il login il wifi puo' non essere ancora
# pronto: riprova per $secondi. Serve anche a non restare appesi: git senza rete puo' aspettare minuti.
function Attendi-Internet([int]$secondi) {
  $scadenza = (Get-Date).AddSeconds($secondi)
  do {
    $client = New-Object System.Net.Sockets.TcpClient
    try { if ($client.ConnectAsync('github.com', 443).Wait(5000)) { return $true } }
    catch { }
    finally { $client.Dispose() }
    Start-Sleep -Seconds 2
  } while ((Get-Date) -lt $scadenza)
  return $false
}

# Esegue git nella cartella del progetto e restituisce quello che scrive; l'esito e' in $LASTEXITCODE.
# "Continue": git scrive anche i messaggi normali come errori, e con "Stop" lo script si fermerebbe.
function Esegui-Git([string[]]$parametri) {
  $ErrorActionPreference = 'Continue'
  & git -C $PSScriptRoot -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=30 @parametri 2>&1 | ForEach-Object { "$_" }
}

# Scarica da GitHub le novita' di main (es. gli aggiornamenti uniti da Dependabot).
# - PC su main: pull, e installa i pacchetti se sono cambiati. Con modifiche non in un commit non tocca niente.
# - PC su un altro ramo: aggiorna solo main, senza spostarsi. Il ramo e i file del lavoro in corso restano com'erano.
# Non ferma mai l'avvio del sito: se qualcosa non va lo scrive nel log e si parte con quello che c'e' gia'.
function Aggiorna-Codice {
  # Nessuna finestra di accesso a GitHub: qui sarebbe nascosta e bloccherebbe l'avvio.
  $env:GIT_TERMINAL_PROMPT = '0'
  $env:GCM_INTERACTIVE = 'never'
  try {
    $ramo = Esegui-Git 'branch', '--show-current'
    if ($LASTEXITCODE -ne 0) { throw "git non funziona: $ramo" }
    $suMain = $ramo -eq 'main'
    if ($suMain) {
      $modifiche = @(Esegui-Git 'status', '--porcelain')
      if ($LASTEXITCODE -ne 0) { throw "git status non riuscito: $modifiche" }
      if ($modifiche.Count -gt 0) {
        Write-Host "Pull saltata: ci sono modifiche non ancora in un commit:`n$($modifiche -join "`n")" -ForegroundColor Yellow
        return
      }
    }
    if (-not (Attendi-Internet 60)) {
      Write-Host 'Pull saltata: GitHub non raggiungibile (manca internet?).' -ForegroundColor Yellow
      return
    }

    $prima = Esegui-Git 'rev-parse', '--short', 'main'
    if ($LASTEXITCODE -ne 0) { throw "ramo main non trovato sul PC: $prima" }
    # Tutti e due vanno solo avanti: se main ha commit locali non ancora su GitHub si fermano senza unire niente.
    # fetch main:main aggiorna main senza passarci sopra, quindi i file aperti non cambiano.
    if ($suMain) { $esito = Esegui-Git 'pull', '--ff-only', 'origin', 'main' }
    else { $esito = Esegui-Git 'fetch', 'origin', 'main:main' }
    if ($LASTEXITCODE -ne 0) { throw "aggiornamento di main non riuscito:`n$($esito -join "`n")" }
    $dopo = Esegui-Git 'rev-parse', '--short', 'main'
    if ($prima -eq $dopo) { Write-Host "main gia' aggiornato ($dopo)." -ForegroundColor Green }
    else {
      Write-Host "main aggiornato da $prima a ${dopo}:" -ForegroundColor Green
      Esegui-Git 'log', '--format=  %h %s', "$prima..$dopo" | Write-Host
    }
    if (-not $suMain) {
      Write-Host "Il PC resta sul ramo '$ramo', senza modifiche ai file." -ForegroundColor Green
      return
    }

    # npm riscrive node_modules\.package-lock.json a ogni installazione: se package-lock.json e' piu' recente
    # i pacchetti sono da aggiornare (anche quando l'installazione della volta prima non era riuscita).
    $elenco = Get-Item (Join-Path $frontend 'package-lock.json')
    $installati = Get-Item (Join-Path $frontend 'node_modules\.package-lock.json') -Force -ErrorAction SilentlyContinue
    if ($installati -and $elenco.LastWriteTime -gt $installati.LastWriteTime) {
      Write-Host 'Pacchetti del frontend cambiati: li installo...' -ForegroundColor Cyan
      $ErrorActionPreference = 'Continue'
      # --no-save: installa e basta. Se npm ritoccasse package-lock.json, la pull dopo verrebbe saltata.
      & npm.cmd install --prefix $frontend --no-save --no-audit --no-fund 2>&1 | ForEach-Object { "$_" } | Write-Host
      if ($LASTEXITCODE -ne 0) { throw 'npm install non riuscito: si riprova al prossimo avvio.' }
      Write-Host 'Pacchetti installati.' -ForegroundColor Green
    }
  }
  catch { Write-Host "Aggiornamento non riuscito, avvio il sito con quello che c'e' gia'. $_" -ForegroundColor Red }
  finally { Remove-Item Env:GIT_TERMINAL_PROMPT, Env:GCM_INTERACTIVE -ErrorAction SilentlyContinue }
}

# ---------------------------------------------------------------- pull automatica (solo al login)
# A sito spento: con il sito acceso i file cambierebbero mentre sta girando.
if ($Automatico -and -not (Porta-Aperta $portaBackend) -and -not (Porta-Aperta $portaFrontend)) { Aggiorna-Codice }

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
