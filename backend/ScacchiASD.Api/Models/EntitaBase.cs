namespace ScacchiASD.Api.Models;

// Base di ogni tabella del database (regola del progetto, vedi CLAUDE.md): un numero che cresce da
// solo, quando la riga e' stata creata e quando e' stata modificata l'ultima volta.
// Le due date le mette ScacchiASDContext al salvataggio: nel codice non si scrivono mai a mano,
// cosi' nessuno se le puo' dimenticare.
public abstract class EntitaBase
{
  public int Id { get; set; }
  public DateTimeOffset DataCreazione { get; set; }
  // Alla creazione uguale a DataCreazione, poi cambia a ogni modifica di un campo qualsiasi.
  public DateTimeOffset DataModifica { get; set; }
}
