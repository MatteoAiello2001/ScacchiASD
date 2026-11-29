# Accende da solo l'ambiente di DEV quando fai il login su Windows, cosi' http://localhost:4201
# e' gia' acceso e si aggiorna da solo a ogni modifica del codice.
# Crea nell'Utilita' di pianificazione di Windows l'attivita' \ScacchiASD\ScacchiASD DEV,
# che al login (con 30 secondi di ritardo) lancia startup-dev.ps1 -Automatico.
#
# Uso (da PowerShell, nella radice del progetto; non serve essere amministratori):
#   powershell -ExecutionPolicy Bypass -File .\avvio-automatico-dev.ps1          crea (o aggiorna) l'attivita'
#   powershell -ExecutionPolicy Bypass -File .\avvio-automatico-dev.ps1 -Togli   la toglie
#
# Per vederla: menu Start > "Utilita' di pianificazione" > cartella ScacchiASD
# (da li' si puo' anche disattivare o lanciare a mano).

param([switch]$Togli)

$ErrorActionPreference = 'Stop'

$cartella = '\ScacchiASD\'
$nome     = 'ScacchiASD DEV'
$utente   = "$env:USERDOMAIN\$env:USERNAME"

if ($Togli) {
  Unregister-ScheduledTask -TaskPath $cartella -TaskName $nome -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Avvio automatico del dev tolto." -ForegroundColor Green
  exit
}

$script = Join-Path $PSScriptRoot 'startup-dev.ps1'
$azione = New-ScheduledTaskAction -Execute 'powershell.exe' -WorkingDirectory $PSScriptRoot `
  -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`" -Automatico"

$attivazione = New-ScheduledTaskTrigger -AtLogOn -User $utente
$attivazione.Delay = 'PT30S'   # 30 secondi dopo il login, per non rallentare l'accesso

$impostazioni = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew

$chi = New-ScheduledTaskPrincipal -UserId $utente -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskPath $cartella -TaskName $nome -Action $azione -Trigger $attivazione `
  -Settings $impostazioni -Principal $chi -Force `
  -Description "Accende backend e frontend di ScacchiASD in sviluppo al login (startup-dev.ps1 -Automatico)." | Out-Null

Write-Host "Avvio automatico del dev attivo: al prossimo login http://localhost:4201 parte da solo." -ForegroundColor Green
Write-Host "Per accenderlo adesso senza rifare il login: Start-ScheduledTask -TaskPath '$cartella' -TaskName '$nome'"
