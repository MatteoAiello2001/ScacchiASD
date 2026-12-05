// Il database gratuito di Azure va in pausa dopo un'ora senza uso e per ripartire ci mette
// circa un minuto, a volte di piu'. Le pagine che lo usano (form e lista dei soci) aspettano
// fino a 3 minuti prima di dare errore: intanto il server riprova da solo (Program.cs).
export const TEMPO_MASSIMO_MS = 180_000;

// Dopo questo tempo la pagina avvisa che sta ancora lavorando.
export const ATTESA_LUNGA_MS = 10_000;
