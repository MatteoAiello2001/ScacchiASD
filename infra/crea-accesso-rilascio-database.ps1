# Permette al rilascio GitHub (deploy.yml, passo "Aggiorna database") di aggiornare le tabelle del
# database. Prima lo faceva l'app a ogni avvio: ma cosi' ogni riavvio di Azure (circa uno al giorno)
# svegliava il database e consumava un'ora delle 55 gratuite del mese.
#
# Cosa crea:
# - ruolo "ScacchiASD regole firewall SQL": solo aprire/chiudere regole firewall dei server SQL;
# - lo assegna a ogni identita' di rilascio SOLO sul proprio server (staging non tocca prod);
# - nel database, l'utente per l'identita' di rilascio (modifica tabelle, lettura e scrittura).
# Durante il rilascio GitHub apre una regola firewall con il proprio indirizzo e la toglie subito dopo.
#
# Costo: nessuno. Eseguito il 05/12/2026 (i comandi si possono rilanciare: non duplicano niente).
# Requisiti: Azure CLI (az login) e sqlcmd; serve essere amministratore Entra dei server SQL e avere
# il proprio indirizzo nel firewall (regola CasaAiello).
# Uso: powershell -ExecutionPolicy Bypass -File .\infra\crea-accesso-rilascio-database.ps1

$ErrorActionPreference = 'Stop'

$gruppo = 'rg-scacchiasd'
$ruolo  = 'ScacchiASD regole firewall SQL'
# identita' di rilascio -> server SQL del suo ambiente
$ambienti = @(
  @{ Identita = 'id-scacchiasd-github-staging'; Server = 'scacchiasd-sql-staging' },
  @{ Identita = 'id-scacchiasd-github';         Server = 'scacchiasd-sql' }
)

function Esegui {
  $comando = $args[0]
  $argomenti = $args[1..($args.Length - 1)]
  & $comando @argomenti
  if ($LASTEXITCODE -ne 0) { throw "Comando fallito: $comando $argomenti" }
}

$abbonamento = (Esegui az account show --query id -o tsv)

Write-Host "`n== Ruolo '$ruolo'" -ForegroundColor Cyan
$esiste = (Esegui az role definition list --custom-role-only true --name $ruolo --query "length(@)" -o tsv)
if ($esiste -eq '0') {
  $file = Join-Path $env:TEMP 'ruolo-firewall-sql.json'
  @{
    Name             = $ruolo
    Description      = 'Solo aprire e chiudere regole firewall dei server SQL: lo usa il rilascio GitHub per aggiornare il database.'
    Actions          = @(
      'Microsoft.Sql/servers/read',
      'Microsoft.Sql/servers/firewallRules/read',
      'Microsoft.Sql/servers/firewallRules/write',
      'Microsoft.Sql/servers/firewallRules/delete'
    )
    NotActions       = @()
    AssignableScopes = @("/subscriptions/$abbonamento/resourceGroups/$gruppo")
  } | ConvertTo-Json | Set-Content -Path $file -Encoding ascii
  Esegui az role definition create --role-definition "@$file" -o none
}

foreach ($a in $ambienti) {
  $principale = (Esegui az identity show -g $gruppo -n $a.Identita --query principalId -o tsv)
  $server     = (Esegui az sql server show -g $gruppo -n $a.Server --query id -o tsv)

  Write-Host "`n== $($a.Identita): ruolo sul server $($a.Server)" -ForegroundColor Cyan
  Esegui az role assignment create --assignee-object-id $principale --assignee-principal-type ServicePrincipal `
    --role $ruolo --scope $server -o none

  Write-Host "== $($a.Identita): utente nel database ScacchiASD" -ForegroundColor Cyan
  # OBJECT_ID = principalId dell'identita' (non il clientId). Se il database e' in pausa la prima
  # connessione lo sveglia: -l 90 aspetta fino a 90 secondi.
  Esegui sqlcmd -S "tcp:$($a.Server).database.windows.net,1433" -d ScacchiASD --authentication-method ActiveDirectoryDefault -l 90 -b -Q @"
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = '$($a.Identita)')
  CREATE USER [$($a.Identita)] FROM EXTERNAL PROVIDER WITH OBJECT_ID = '$principale';
ALTER ROLE db_ddladmin ADD MEMBER [$($a.Identita)];
ALTER ROLE db_datareader ADD MEMBER [$($a.Identita)];
ALTER ROLE db_datawriter ADD MEMBER [$($a.Identita)];
"@
}

Write-Host "`nFatto." -ForegroundColor Green
