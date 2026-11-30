# Crea il servizio di invio email (Azure Communication Services - Email) usato da ScacchiASD.
# Mittente: noreply@iscrizioni.scacchicinisello.it (sottodominio dell'associazione, vedi in fondo).
# Creato prima con il dominio gratuito gestito da Azure (DoNotReply@<codice>.azurecomm.net), con limiti
# di invio bassi: va bene per le prove; per l'uso vero servira' un dominio proprio.
# Dati conservati in Europa. Un solo servizio per dev, staging e prod.
#
# Costo: a consumo, circa 0,00025 euro per email.
# L'app invia senza password: in locale con il login di Azure CLI, su Azure con la sua identita'
# (a cui va dato il permesso sul servizio quando si rilascia).
#
# Eseguito il 30/11/2026. Requisiti: Azure CLI con l'estensione communication.
# Uso: powershell -ExecutionPolicy Bypass -File .\infra\crea-email.ps1

$ErrorActionPreference = 'Stop'

$gruppo     = 'rg-scacchiasd'
$servEmail  = 'ecs-scacchiasd'   # servizio email (domini e mittenti)
$servComm   = 'acs-scacchiasd'   # servizio di comunicazione (quello che l'app chiama per inviare)

function Esegui {
  $comando = $args[0]
  $argomenti = $args[1..($args.Length - 1)]
  & $comando @argomenti
  if ($LASTEXITCODE -ne 0) { throw "Comando fallito: $comando $argomenti" }
}

Write-Host "`n== Servizio Communication attivo sull'abbonamento" -ForegroundColor Cyan
Esegui az extension add --name communication --upgrade --only-show-errors
Esegui az provider register --namespace Microsoft.Communication --wait

Write-Host "`n== Servizio email $servEmail con dominio gestito da Azure" -ForegroundColor Cyan
Esegui az communication email create -n $servEmail -g $gruppo --location global --data-location europe -o none
Esegui az communication email domain create --domain-name AzureManagedDomain --email-service-name $servEmail -g $gruppo --location global --domain-management AzureManaged -o none
$dominioId = (Esegui az communication email domain show --domain-name AzureManagedDomain --email-service-name $servEmail -g $gruppo --query id -o tsv)

Write-Host "`n== Servizio di comunicazione $servComm collegato al dominio" -ForegroundColor Cyan
Esegui az communication create -n $servComm -g $gruppo --location global --data-location europe --linked-domains $dominioId -o none

$mittente = (Esegui az communication email domain show --domain-name AzureManagedDomain --email-service-name $servEmail -g $gruppo --query mailFromSenderDomain -o tsv)
$host_    = (Esegui az communication show -n $servComm -g $gruppo --query hostName -o tsv)
Write-Host "`n== Fatto" -ForegroundColor Green
Write-Host "Endpoint: https://$host_"
Write-Host "Mittente: DoNotReply@$mittente"

# ---------------------------------------------------------------- dominio dell'associazione
# Con il mittente di Azure (azurecomm.net) le email finiscono nello spam: dominio condiviso.
# Per questo si spedisce da noreply@iscrizioni.scacchicinisello.it (fatto il 30/11/2026).
# 1. Registrazione del sottodominio: Azure restituisce i record DNS da aggiungere.
#      az communication email domain create --domain-name iscrizioni.scacchicinisello.it `
#        --email-service-name ecs-scacchiasd -g rg-scacchiasd --location global `
#        --domain-management CustomerManaged --user-engmnt-tracking Disabled
# 2. Record aggiunti nel DNS dell'associazione (cPanel > Zone Editor di scacchicinisello.it):
#      TXT   iscrizioni                                             ms-domain-verification=<codice>
#      TXT   iscrizioni                                             v=spf1 include:spf.protection.outlook.com -all
#      CNAME selector1-azurecomm-prod-net._domainkey.iscrizioni     selector1-azurecomm-prod-net._domainkey.azurecomm.net
#      CNAME selector2-azurecomm-prod-net._domainkey.iscrizioni     selector2-azurecomm-prod-net._domainkey.azurecomm.net
#      TXT   _dmarc.iscrizioni                                      v=DMARC1; p=none;
# 3. Verifica (Domain, SPF, DKIM, DKIM2):
#      az communication email domain initiate-verification --domain-name iscrizioni.scacchicinisello.it `
#        --email-service-name ecs-scacchiasd -g rg-scacchiasd --verification-type <tipo>
# 4. Mittente "noreply" con nome visualizzato "ScacchiASD", dominio collegato al servizio:
#      az communication email domain sender-username create --email-service-name ecs-scacchiasd `
#        --domain-name iscrizioni.scacchicinisello.it -g rg-scacchiasd --sender-username noreply `
#        --username noreply --display-name "ScacchiASD"
#      az communication update -n acs-scacchiasd -g rg-scacchiasd --linked-domains <id AzureManagedDomain> <id iscrizioni>
# 5. Nell'app: Email:Mittente = noreply@iscrizioni.scacchicinisello.it (appsettings.json).
