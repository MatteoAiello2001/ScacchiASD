# Regole del progetto ScacchiASD

Le leggono Claude (all'inizio di ogni sessione) e il revisore delle PR (`.claude/agents/revisore.md`).
Come si lavora, ambienti, rilascio e risorse Azure sono nel [README](README.md): qui solo le regole.
Quando nasce una regola nuova (una correzione, un errore da non ripetere, un pezzo nuovo dell'app)
si aggiunge qui nella stessa PR.

## Chi decide
- Le decisioni sono del proprietario del progetto: Claude propone, non parte senza un "via" esplicito.
  Una domanda ("possiamo fare X?") non e' un via.
- Si fa solo quello che e' stato chiesto. Le idee in piu' si propongono a parte, mai dentro la modifica.
- Produzione: solo su richiesta esplicita ("metti su prod"). Mai merge o rilascio in prod di propria iniziativa.
- Niente commit finche' il proprietario non ha provato in locale e detto ok.

## Codice
- Indentazione: sempre 2 spazi (`.editorconfig`), in ogni tipo di file.
- Nomi in inglese nel codice e nel database (`Member`, tabella `Members`, `/api/members`).
  Restano in italiano: le scritte del sito e delle email, gli indirizzi delle pagine (`/conferma`, `/admin/soci`: i link gia'
  inviati devono funzionare), i nomi delle impostazioni (es. `AntiRobot:ChiaveSegreta`) e i commenti, che spiegano il perche'.
- I nomi di tabelle e colonne nuove li approva il proprietario prima di crearle.
- Ogni comportamento nuovo ha i suoi test, compresi i casi di errore. Il backend per ora non ha un progetto
  di test (SCAC-1): finche' non c'e', le modifiche al backend si provano a mano in locale e la prova si scrive nella PR.
- Prima del push: `dotnet format`, `dotnet build`, `npm run format:check`, `npm run build`, `npm run test:ci` (vedi README).
- Dopo ogni commit di correzione si aggiorna la descrizione della PR: deve descrivere il codice che verra' unito.

## Sicurezza e privacy
- Mai chiavi, password o segreti nel codice, nei file di configurazione o in chat: solo nelle impostazioni
  dell'app su Azure (es. `AntiRobot__ChiaveSegreta`). Le chiavi pubbliche (es. chiave del sito Turnstile) possono stare nel codice.
- Nomi ed email dei soci sono dati personali: visibili solo nell'area riservata, che in prod resta spenta
  (`AreaRiservata:Attiva` = false) finche' non c'e' il login. Mai dati personali nei log o negli indirizzi delle pagine.
- Ogni indirizzo pubblico che scrive dati, manda email o usa il database deve avere protezioni contro l'abuso:
  limite di richieste, "non sono un robot" verificato dal server prima di toccare il database (finche' non c'e' il login),
  controlli lato server (mai fidarsi solo del frontend).
- I link con un codice segreto (es. conferma dell'email) non fanno niente da soli all'apertura: serve un gesto della
  persona (pulsante), perche' antivirus e anteprime aprono i link da soli. L'indirizzo del sito nei link viene da
  `Sito:Indirizzo`, mai dalla richiesta (che si puo' falsificare).
- Le email partono solo con testo fisso: chi compila un form non deve poterne scrivere il contenuto.
  I campi del form che finiscono nell'email accettano solo caratteri che non formano link o indirizzi
  (es. nome: solo lettere, spazi, apostrofi e trattini), controllati dal server.
- Mai dati personali nei log, nemmeno negli errori (es. l'indirizzo a cui un'email non e' partita).
- Sul database di staging solo dati finti.

## Database e costi Azure
- `SysCreation` e `SysModified` le mette `ScacchiASDContext` a ogni salvataggio: mai a mano nel codice.
  `Id` non si mostra nelle pagine.
- Se a una tabella che esiste serve un ordine di colonne diverso, la migration la ricostruisce (SQL Server aggiunge
  le colonne nuove sempre in fondo): esempio `CampiComuni`. Prima di unirla si prova su un database di prova:
  dalla versione di prod, ritorno indietro e di nuovo avanti, database vuoto.
- Ogni colonna ha una sola scritta italiana sul sito, sempre la stessa (`SysCreation` = "Data creazione"): tabella nel README.
- Il database gratuito ha circa 55 ore al mese per ambiente: niente deve svegliarlo senza motivo (avvio dell'app,
  sveglia `la-scacchiasd-sveglia`, apertura delle pagine pubbliche). Si sveglia solo quando una persona (superato il "non sono un robot")
  salva, conferma l'email o apre la lista.
- La sveglia chiama solo `/api/info`, che non usa il database.
- Le migration le applica il rilascio (passo "Aggiorna database" di `deploy.yml`), non l'app all'avvio.
  Devono solo aggiungere (niente colonne tolte o rinominate di colpo): la versione ancora online deve continuare a funzionare.
  Unica eccezione, decisa dal proprietario: `EnglishNames` (nomi in inglese), con il form fermo per qualche minuto durante il rilascio.
  Dopo `migrations add`: `dotnet format whitespace` (EF genera 4 spazi).
- Ogni attesa sul database (fino a qualche minuto quando si sveglia) ha un messaggio per l'utente e tentativi automatici.
- Nuove risorse o servizi a pagamento: si dicono prima, con il costo.

## Interfaccia
- Da ogni pagina si deve poter tornare indietro: nessun vicolo cieco.
- Messaggi chiari in italiano, senza dettagli tecnici; per ogni errore l'utente sa cosa fare (es. pulsante Riprova).
- Il sito deve funzionare anche dal telefono, anche sui piu' stretti (320px): niente esce dallo schermo,
  compreso il riquadro "non sono un robot" (formato compatto quando serve).
- Ogni attesa lunga dice quanto ci vuole di solito (avvio del database: circa un minuto, misurato sui log)
  e, se si supera, che ci sta mettendo piu' del solito.
