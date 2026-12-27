# ScacchiASD

Web app per la gestione dell'ASD di scacchi. Frontend Angular, backend ASP.NET Core con Entity Framework Core, database SQL Server.

```
ws-scacchiasd/
├── .github/     CI (workflows/ci.yml), rilascio (workflows/deploy.yml), merge automatico di Dependabot (workflows/dependabot-automatico.yml), Dependabot (dependabot.yml)
├── backend/     Soluzione .NET (ScacchiASD.slnx) con il progetto ScacchiASD.Api
├── frontend/    Angular
├── infra/       script di creazione delle risorse Azure
├── startup-dev.ps1   avvia il dev (backend + frontend, con ricaricamento automatico) e gestisce l'avvio automatico al login
└── stop-dev.ps1      ferma il dev
```

## Come si lavora

Un solo branch fisso, **`main`**, protetto: niente push diretto, solo pull request con i controlli verdi, chiuse con **Squash and merge** (storia lineare, un commit per PR).

| Ambiente | Cosa contiene |
|----------|---------------|
| **dev** | il proprio branch, sul PC |
| **staging** | **`main`**: si aggiorna da solo a ogni merge |
| **produzione** | l'**ultima etichetta `vX.Y.Z`** rilasciata (vedi [Rilascio](#rilascio)) |

In Sourcetree o su GitHub: le etichette `v…` accanto ai commit indicano cosa è andato in produzione; i commit sopra l'ultima etichetta sono in staging ma non ancora in produzione.

1. Parti da `main` aggiornato e crea un branch:
   - `feature/<descrizione>` per una funzionalità nuova (es. `feature/anagrafica-soci`)
   - `fix/<descrizione>` per una correzione (es. `fix/nome-vuoto`)
   - `chore/<descrizione>` per manutenzione, configurazione, aggiornamenti
2. Committa sul branch e fai push.
3. Apri una pull request verso `main`.
4. La CI (GitHub Actions) controlla backend e frontend. Si fa merge solo con entrambi i controlli verdi.
   Prima del merge la PR passa anche dal **revisore** (`.claude/agents/revisore.md`, regole in `CLAUDE.md`): un resoconto "da sistemare / da valutare / ok". Con un "da sistemare" la PR non si unisce finché non è risolto o deciso insieme.
5. **Squash and merge**: il branch si cancella da solo e staging si aggiorna da solo.
6. Per portare in produzione: nuova etichetta `vX.Y.Z` (Release di GitHub) sull'ultimo commit di `main`.

Tutto quello che è in `main` va in staging e, con la prossima etichetta, in produzione: una modifica non pronta per la produzione va finita o tolta da `main` prima del rilascio.

### Cosa controlla la CI

| Job        | Controlli                                                                                     |
|------------|-----------------------------------------------------------------------------------------------|
| `Backend`  | formattazione (`dotnet format`), build, nessuna migration mancante rispetto ai modelli         |
| `Frontend` | formattazione (Prettier), build di produzione, test                                           |

Per non scoprire gli errori solo sulla pull request, gli stessi controlli si lanciano in locale (vedi [Controlli prima del push](#controlli-prima-del-push)).

### Dipendenze

Dependabot apre le pull request su `main` **il primo giorno del mese**: una con gli aggiornamenti piccoli del backend (NuGet), una con quelli del frontend (npm), una per GitHub Actions. I salti di versione di NuGet e npm hanno una PR ciascuno. Le **correzioni di sicurezza** arrivano appena escono. Le major di Angular sono escluse: si fanno a mano con `ng update`.

Il workflow **Dependabot automatico** (`.github/workflows/dependabot-automatico.yml`) gestisce da solo gli aggiornamenti **piccoli** (correzioni e versioni minori): aspetta i controlli verdi, fa il merge su `main`, cancella il ramo della PR e avvia il rilascio su staging. Gli aggiornamenti **grandi** (salti di versione) restano aperti da guardare a mano. In produzione arrivano con la prossima etichetta.

## Ambienti

| Ambiente    | Codice | Indirizzo | Server database | Database | `ASPNETCORE_ENVIRONMENT` |
|-------------|--------|-----------|-----------------|----------|--------------------------|
| Development | il proprio branch | http://localhost:4201 | `localhost` (il proprio PC) | `ScacchiASD` | `Development` |
| Staging     | `main` | https://scacchiasd-staging-ffh9gyhjgsdcbcgd.italynorth-01.azurewebsites.net | `scacchiasd-sql-staging.database.windows.net` | `ScacchiASD` | `Staging` |
| Production  | ultima etichetta `vX.Y.Z` | https://scacchiasd-c7gxdch7amgsb4cf.italynorth-01.azurewebsites.net | `scacchiasd-sql.database.windows.net` | `ScacchiASD` | `Production` |

Il database si chiama uguale in tutti gli ambienti: cambia solo il server. Staging e prod hanno ciascuno il proprio server e il proprio database: le prove su staging non toccano i dati di prod.

- Dev: la stringa di connessione è in `backend/ScacchiASD.Api/appsettings.Development.json`. Il backend entra con il proprio utente Windows.
- Staging e prod: la stringa di connessione è in `appsettings.Staging.json` / `appsettings.Production.json` e **non contiene password**. L'app entra nel database con la sua identità gestita di Azure (utente `scacchiasd-staging` / `scacchiasd` nel database, con i ruoli `db_datareader`, `db_datawriter`, `db_ddladmin`).

Il frontend chiede al backend (`/api/info`) in che ambiente si trova e che versione è. Nell'header compaiono la scritta gialla dell'ambiente (non in prod) e la versione (vedi [Numeri di versione](#numeri-di-versione-semantic-versioning)).

## Rilascio

```
merge su main           ──► Pacchetto ──► Staging    ──► controllo    (versione es. v1.0.1-3-gab12cd3)
nuova etichetta vX.Y.Z  ──► Pacchetto ──► Produzione ──► controllo    (versione es. v1.0.2)
```

1. **Staging**: ogni merge su `main` fa partire il workflow **Deploy** (`.github/workflows/deploy.yml`) e pubblica su staging.
2. **Produzione**: si crea una **Release di GitHub** con una nuova etichetta `vX.Y.Z` sull'ultimo commit di `main` (pagina *Releases* del repo, con l'elenco delle modifiche generato dalle PR). L'etichetta fa partire il rilascio in produzione.
3. **Controllo**: dopo ogni rilascio il workflow chiama `/api/info` e verifica che il sito risponda con la versione appena pubblicata; se no, il rilascio diventa rosso.

### Numeri di versione (Semantic Versioning)

| Cifra | Quando sale | Esempio |
|-------|-------------|---------|
| ultima (correzione) | correzioni e aggiornamenti, niente di nuovo per chi usa il sito | `v1.0.6` → `v1.0.7` |
| in mezzo (minore) | funzione nuova | `v1.0.7` → `v1.1.0` |
| prima (maggiore) | cambiamento grosso e incompatibile | `v1.4.2` → `v2.0.0` |

La versione si vede in alto a destra nel sito:
- **produzione**: l'etichetta, es. `v1.0.1`
- **staging**: formato di `git describe`, es. `v1.0.1-3-gab12cd3` = 3 commit dopo `v1.0.1`, commit `ab12cd3` (solo `v1.0.1` se staging è identico alla produzione)
- **dev**: `locale`

Le etichette `v…` sono protette: le crea solo un amministratore e non si possono cancellare né spostare.

**Tornare a una versione precedente**: **Actions → Deploy → Run workflow**, scegliendo l'etichetta (es. `v1.0.3`): ripubblica in produzione quella versione.

Lo storico dei rilasci è nella pagina *Releases* e in **Settings → Environments** (o nella pagina del repo, sezione *Deployments*). Le migration mancanti le applica il rilascio stesso (passo "Aggiorna database" di `deploy.yml`), prima di pubblicare l'app: l'app all'avvio non tocca il database, così i riavvii di Azure non lo svegliano e non consumano le ore gratuite. Per entrare nel database l'identità di rilascio apre una regola firewall temporanea (ruolo "ScacchiASD regole firewall SQL", vedi `infra/crea-accesso-rilascio-database.ps1`).

## Azure

Tutto sta nel gruppo di risorse `rg-scacchiasd` (Italy North):

| Risorsa                         | Ambiente | Cosa è                                                      |
|---------------------------------|----------|-------------------------------------------------------------|
| `plan-scacchiasd`               | entrambi | piano App Service F1 (gratuito), condiviso dalle due app    |
| `scacchiasd`                    | prod     | App Service: il sito (backend + frontend)                   |
| `scacchiasd-staging`            | staging  | App Service: il sito                                        |
| `scacchiasd`                    | prod     | Application Insights: errori e richieste del sito           |
| `scacchiasd-staging`            | staging  | Application Insights (tetto di 100 MB di dati al giorno)    |
| `scacchiasd-sql` / `ScacchiASD` | prod     | server SQL (solo autenticazione Microsoft Entra) e database, offerta gratuita |
| `scacchiasd-sql-staging` / `ScacchiASD` | staging | come sopra                                       |
| `id-scacchiasd-github`          | prod     | identità con cui GitHub Actions pubblica su prod            |
| `id-scacchiasd-github-staging`  | staging  | identità con cui GitHub Actions pubblica su staging (non può toccare prod) |
| `la-scacchiasd-sveglia`         | entrambi | Logic App: ogni 10 minuti chiama `/api/info` di prod e staging, così le app non si spengono |

Staging è stato creato con `infra/crea-staging.ps1`: lo script documenta cosa esiste su Azure e su GitHub (environment `staging`). In seguito: `staging` si pubblica da `main`, `production` solo dalle etichette `v…`.

Limiti del piano gratuito:
- App: 60 minuti di CPU al giorno; l'app si spegne dopo circa 20 minuti senza visite e la prima pagina dopo è lenta (circa 2 minuti). Per evitarlo la Logic App `la-scacchiasd-sveglia` (creata con `infra/crea-sveglia.ps1`) chiama ogni 10 minuti `/api/info` di prod e staging: non usa il database, quindi non consuma le sue ore (non va mai usato un indirizzo che legge il database, come `/api/members`). Costo circa 0,20 € al mese. Cronologia: portale Azure → `la-scacchiasd-sveglia` → **Cronologia esecuzioni**.
- Database: va in pausa dopo 60 minuti senza uso (fisso con l'offerta gratuita). Quota di 100.000 secondi vCore al mese, circa 55 ore di database acceso; se finisce, il database si sospende fino al mese successivo. Ogni database (staging e prod) ha la sua quota.

### Protezione degli indirizzi pubblici

Il form di iscrizione, la pagina di conferma dell'email e la lista dei soci (dove è accesa) sono aperti a tutti, quindi sono protetti da:
- riquadro "non sono un robot" di **Cloudflare Turnstile** (gratuito), lo stesso componente in tutte e tre le pagine (`app-anti-robot`). Il server verifica il token con Cloudflare **prima** di toccare il database: così i programmi automatici non lo svegliano. Un solo widget per staging e prod, con i due indirizzi azurewebsites.net tra i nomi di dominio. Chiave del sito (pubblica) in `appsettings.json` → `AntiRobot:ChiaveSito`; chiave segreta **solo** nelle impostazioni dell'app su Azure (Impostazioni → Variabili di ambiente) come `AntiRobot__ChiaveSegreta`, mai nel codice. Senza chiave segreta il server rifiuta tutte le richieste. In dev ci sono le chiavi di test di Cloudflare, che passano sempre;
- limiti per indirizzo internet: 5 iscrizioni all'ora (`Iscrizioni:LimiteOrario`) e 30 richieste all'ora tra conferme e lista (`Iscrizioni:LimiteOrarioDatabase`);
- massimo 3 richieste di iscrizione al giorno con la stessa email;
- testo dell'email fisso: chi compila sceglie solo nome ed email, e il nome può contenere solo lettere, spazi, apostrofi e trattini (niente link o indirizzi, controllato dal server).

### Conferma dell'email

Dopo l'iscrizione parte un'email con il pulsante **Conferma la tua email**, che porta alla pagina `/conferma?codice=...` del sito (indirizzo in `Sito:Indirizzo` di `appsettings.{Ambiente}.json`).
- La pagina non conferma da sola all'apertura: servono il "non sono un robot" e il clic su **Conferma la mia email**. Antivirus e anteprime dei programmi di posta aprono i link per controllarli e confermerebbero al posto della persona.
- Il codice è di 43 caratteri casuali; nel database c'è solo la sua impronta (SHA-256), quindi chi legge il database non può confermare. Per ora il link non scade.
- Nella tabella `Members`: `IsEmailConfirmed` (0/1) e `EmailConfirmationDate` (vuota finché non conferma); la richiesta è la `SysCreation` (campi comuni, vedi "Database"). Per i soci inseriti prima della conferma dell'email (senza data di richiesta) `SysCreation` è il giorno in cui la migration `CampiComuni` è arrivata su quel database.
- Nell'email c'è il riepilogo dei dati inseriti ("I tuoi dati": Nome, Email), come la ricevuta di un modulo online. Per un campo nuovo del form si aggiunge una riga al riepilogo in `MembersController.Create`.
- Se l'email non parte la richiesta resta salvata (da confermare) e il sito dice di riprovare. Nel log c'è l'errore ma non l'indirizzo.

L'area riservata (`/admin/soci`, lista con nomi ed email) è **spenta in prod** (`AreaRiservata:Attiva` = false in `appsettings.Production.json`) finché non c'è il login: in prod i dati si guardano da SSMS. Su staging è accesa: solo dati finti.

### Accesso ai database da SSMS

| Campo          | Valore |
|----------------|--------|
| Server name    | `scacchiasd-sql.database.windows.net` (prod) o `scacchiasd-sql-staging.database.windows.net` (staging) |
| Authentication | Microsoft Entra MFA, con il proprio account amministratore |
| Encryption     | Mandatory |

Il firewall del server accetta solo Azure e gli indirizzi IP aggiunti a mano: se cambia l'IP di casa, va aggiunto in **server SQL → Rete → Aggiungi l'indirizzo IPv4 client**.

## Sviluppo locale

### Porte in sviluppo

| Pezzo    | Indirizzo                | Note                                                     |
|----------|--------------------------|----------------------------------------------------------|
| Backend  | https://localhost:7244   | quella da usare                                          |
| Backend  | http://localhost:5019    | stesso backend senza https (dal modello di .NET, non usata) |
| Frontend | http://localhost:4201    | `/api` viene girato al backend su 7244 dal proxy         |
| Database | SQL Server su `localhost` | database `ScacchiASD`                                   |

Il frontend usa la 4201 (non la 4200 predefinita di Angular) per poter girare insieme ad altri progetti Angular sullo stesso PC.

### Dev sempre acceso

Backend e frontend si accendono **da soli al login su Windows** e restano accesi: http://localhost:4201 è pronto un minuto circa dopo l'accesso. Entrambi si **ricaricano da soli** quando cambia il codice (backend con `dotnet watch`, frontend con `ng serve`): non serve riavviarli. Mostrano sempre il **branch su cui si trova il PC**.

Prima di accendere il sito, l'avvio automatico **scarica da solo le novità di `main`** (`git pull --ff-only`) e, se è cambiato l'elenco dei pacchetti, li installa. Se il PC è su un altro branch aggiorna solo `main`, senza spostarsi: il branch e i file del lavoro in corso restano com'erano. Se è su `main` con modifiche non ancora in un commit, o manca internet, non tocca niente. Il sito parte in ogni caso, e in `avvio.log` c'è scritto cosa è stato fatto. Vale per accensione, riavvio e nuovo accesso a Windows, non quando il PC si risveglia dalla sospensione.

L'avvio automatico è un'attività dell'**Utilità di pianificazione** di Windows (cartella `\All\ScacchiASD`, attività `ScacchiASD DEV`): al login, con 30 secondi di ritardo, lancia `startup-dev.ps1 -Automatico`, **senza finestre** né browser. Quello che backend e frontend scriverebbero nelle finestre va nei log in `C:\All\Logs\ScacchiASD` (`backend.log`, `frontend.log`, `avvio.log`), che ripartono puliti a ogni avvio. Si crea o si toglie con:

```powershell
powershell -ExecutionPolicy Bypass -File .\startup-dev.ps1 -AttivaAvvioAutomatico
powershell -ExecutionPolicy Bypass -File .\startup-dev.ps1 -TogliAvvioAutomatico
```

Dall'Utilità di pianificazione si può anche disattivare o lanciare a mano.

### Avvio e arresto a mano

Tutto insieme (due finestre PowerShell: parte il backend, il frontend parte solo quando il backend risponde, poi si apre il browser; se uno dei due è già acceso non viene riavviato). Il comando funziona sia da cmd sia da PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\startup-dev.ps1
```

Per fermare tutto (chiude le due finestre e libera le porte, anche se backend o frontend sono stati avviati a mano):

```powershell
powershell -ExecutionPolicy Bypass -File .\stop-dev.ps1
```

Oppure separatamente.

Backend (https://localhost:7244), da Visual Studio aprendo `backend/ScacchiASD.slnx` con il profilo `Development`, oppure:

```bash
cd backend
dotnet run --project ScacchiASD.Api --launch-profile Development
```

Frontend (http://localhost:4201). Le chiamate a `/api` vengono girate al backend dal proxy (`proxy.conf.json`):

```bash
cd frontend
npm install
npm start
```

## Database (migration EF Core)

Lo schema del database è definito nel backend (`Models/` e `Data/ScacchiASDContext.cs`). Le migration lo portano sul database.

Ogni tabella eredita da `Models/BaseEntity.cs` tre campi comuni, sempre le prime tre colonne:
- `Id`: numero che cresce da solo;
- `SysCreation`: quando la riga è stata inserita;
- `SysModified`: l'ultima modifica (alla creazione è uguale a `SysCreation`).

Le due date le mette `ScacchiASDContext` a ogni salvataggio, per tutte le tabelle. Hanno anche un valore di riserva del database (`SYSDATETIMEOFFSET()`), così una riga inserita a mano da SSMS ha comunque le date; se invece si **modifica** una riga a mano, `SysModified` va aggiornata a mano.

I nomi nel database e nel codice sono in inglese, le scritte sul sito in italiano. Tabella `Members` (i soci):

| Colonna | Scritta sul sito | Cosa contiene |
|---------|------------------|---------------|
| `Id` | non si mostra | numero che cresce da solo |
| `SysCreation` | Data creazione | quando è arrivata la richiesta |
| `SysModified` | non si mostra | ultima modifica |
| `FullName` | Nome | nome e cognome |
| `Email` | Email | vuota per i soci inseriti prima che esistesse |
| `IsEmailConfirmed` | Email confermata | 0 o 1 |
| `EmailConfirmationDate` | Data conferma | vuota finché non conferma |
| `ConfirmationCodeHash` | non si mostra | impronta del codice nel link dell'email |

Da `backend`:

```bash
dotnet tool restore
dotnet dotnet-ef database update --project ScacchiASD.Api
```

Dopo aver cambiato un modello, crea una nuova migration e applicala:

```bash
dotnet dotnet-ef migrations add NomeMigration --project ScacchiASD.Api
dotnet dotnet-ef database update --project ScacchiASD.Api
```

Le migration generate da EF usano 4 spazi: per riportarle a 2 spazi (`.editorconfig`), altrimenti la CI fallisce:

```bash
dotnet format ScacchiASD.slnx
```

## Test

```bash
cd frontend
npm test
```

## Controlli prima del push

Gli stessi controlli della CI.

Backend, da `backend`:

```bash
dotnet format ScacchiASD.slnx --verify-no-changes
dotnet build ScacchiASD.slnx
dotnet dotnet-ef migrations has-pending-model-changes --project ScacchiASD.Api
```

Se la formattazione non passa, `dotnet format ScacchiASD.slnx` la sistema.

Frontend, da `frontend`:

```bash
npm run format:check
npm run build
npm run test:ci
```

Se la formattazione non passa, `npm run format` la sistema.
