using Microsoft.EntityFrameworkCore;
using ScacchiASD.Api.Models;

namespace ScacchiASD.Api.Data;

public class ScacchiASDContext(DbContextOptions<ScacchiASDContext> options) : DbContext(options)
{
  public DbSet<Socio> Soci => Set<Socio>();

  protected override void OnModelCreating(ModelBuilder modelBuilder)
  {
    modelBuilder.Entity<Socio>(entity =>
    {
      entity.ToTable("Soci");

      entity.Property(s => s.Nome)
        .IsRequired()
        .HasMaxLength(Socio.NomeMaxLength);

      entity.Property(s => s.Email)
        .HasMaxLength(Socio.EmailMaxLength);

      // SHA-256 in esadecimale: 64 caratteri. Indice unico per trovare subito il socio dal link.
      entity.Property(s => s.ImprontaCodiceConferma)
        .HasMaxLength(64)
        .IsFixedLength();
      entity.HasIndex(s => s.ImprontaCodiceConferma)
        .IsUnique()
        .HasFilter("[ImprontaCodiceConferma] IS NOT NULL");

      // Per il limite di email al giorno per indirizzo.
      entity.HasIndex(s => new { s.Email, s.DataCreazione });

      // Ordine delle colonne dopo i campi comuni (0-2), come nel database.
      entity.Property(s => s.Nome).HasColumnOrder(3);
      entity.Property(s => s.Email).HasColumnOrder(4);
      entity.Property(s => s.EmailConfermata).HasColumnOrder(5);
      entity.Property(s => s.DataConferma).HasColumnOrder(6);
      entity.Property(s => s.ImprontaCodiceConferma).HasColumnOrder(7);
    });

    // Campi comuni di tutte le tabelle (EntitaBase): sempre le prime tre colonne, in quest'ordine.
    // Il valore di riserva del database fa si' che anche una riga inserita a mano (es. da SSMS)
    // abbia le date.
    // Nota: SQL Server aggiunge le colonne nuove sempre in fondo. Se a una tabella che esiste gia'
    // serve un ordine diverso, la migration la ricostruisce (esempio: migration CampiComuni).
    foreach (var tipo in modelBuilder.Model.GetEntityTypes()
      .Where(t => typeof(EntitaBase).IsAssignableFrom(t.ClrType)))
    {
      var entita = modelBuilder.Entity(tipo.ClrType);
      entita.Property(nameof(EntitaBase.Id)).HasColumnOrder(0);
      entita.Property(nameof(EntitaBase.DataCreazione))
        .HasColumnOrder(1)
        .HasDefaultValueSql("SYSDATETIMEOFFSET()");
      entita.Property(nameof(EntitaBase.DataModifica))
        .HasColumnOrder(2)
        .HasDefaultValueSql("SYSDATETIMEOFFSET()");
    }
  }

  // Le date di EntitaBase si mettono qui, a ogni salvataggio, per tutte le tabelle.
  // (Non passano di qui le modifiche fatte con ExecuteUpdate o a mano in SSMS: li' DataModifica
  // va aggiornata a mano.)
  public override int SaveChanges(bool acceptAllChangesOnSuccess)
  {
    AggiornaDate();
    return base.SaveChanges(acceptAllChangesOnSuccess);
  }

  public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
  {
    AggiornaDate();
    return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
  }

  private void AggiornaDate()
  {
    var adesso = DateTimeOffset.UtcNow;
    foreach (var voce in ChangeTracker.Entries<EntitaBase>())
    {
      if (voce.State == EntityState.Added)
      {
        voce.Entity.DataCreazione = adesso;
        voce.Entity.DataModifica = adesso;
      }
      else if (voce.State == EntityState.Modified)
      {
        voce.Entity.DataModifica = adesso;
        // La data di creazione non si cambia mai, nemmeno per sbaglio.
        voce.Property(e => e.DataCreazione).IsModified = false;
      }
    }
  }
}
