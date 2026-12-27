using Microsoft.EntityFrameworkCore;
using ScacchiASD.Api.Models;

namespace ScacchiASD.Api.Data;

public class ScacchiASDContext(DbContextOptions<ScacchiASDContext> options) : DbContext(options)
{
  public DbSet<Member> Members => Set<Member>();

  protected override void OnModelCreating(ModelBuilder modelBuilder)
  {
    modelBuilder.Entity<Member>(entity =>
    {
      entity.ToTable("Members");

      entity.Property(m => m.FullName)
        .IsRequired()
        .HasMaxLength(Member.FullNameMaxLength);

      entity.Property(m => m.Email)
        .HasMaxLength(Member.EmailMaxLength);

      // SHA-256 in esadecimale: 64 caratteri. Indice unico per trovare subito il socio dal link.
      entity.Property(m => m.ConfirmationCodeHash)
        .HasMaxLength(64)
        .IsFixedLength();
      entity.HasIndex(m => m.ConfirmationCodeHash)
        .IsUnique()
        .HasFilter("[ConfirmationCodeHash] IS NOT NULL");

      // Per il limite di email al giorno per indirizzo.
      entity.HasIndex(m => new { m.Email, m.SysCreation });

      // Ordine delle colonne dopo i campi comuni (0-2), come nel database.
      entity.Property(m => m.FullName).HasColumnOrder(3);
      entity.Property(m => m.Email).HasColumnOrder(4);
      entity.Property(m => m.IsEmailConfirmed).HasColumnOrder(5);
      entity.Property(m => m.EmailConfirmationDate).HasColumnOrder(6);
      entity.Property(m => m.ConfirmationCodeHash).HasColumnOrder(7);
    });

    // Campi comuni di tutte le tabelle (BaseEntity): sempre le prime tre colonne, in quest'ordine.
    // Il valore di riserva del database fa si' che anche una riga inserita a mano (es. da SSMS)
    // abbia le date.
    // Nota: SQL Server aggiunge le colonne nuove sempre in fondo. Se a una tabella che esiste gia'
    // serve un ordine diverso, la migration la ricostruisce (esempio: migration CampiComuni).
    foreach (var entityType in modelBuilder.Model.GetEntityTypes()
      .Where(t => typeof(BaseEntity).IsAssignableFrom(t.ClrType)))
    {
      var entity = modelBuilder.Entity(entityType.ClrType);
      entity.Property(nameof(BaseEntity.Id)).HasColumnOrder(0);
      entity.Property(nameof(BaseEntity.SysCreation))
        .HasColumnOrder(1)
        .HasDefaultValueSql("SYSDATETIMEOFFSET()");
      entity.Property(nameof(BaseEntity.SysModified))
        .HasColumnOrder(2)
        .HasDefaultValueSql("SYSDATETIMEOFFSET()");
    }
  }

  // Le date di BaseEntity si mettono qui, a ogni salvataggio, per tutte le tabelle.
  // (Non passano di qui le modifiche fatte con ExecuteUpdate o a mano in SSMS: li' SysModified
  // va aggiornata a mano.)
  public override int SaveChanges(bool acceptAllChangesOnSuccess)
  {
    UpdateSysDates();
    return base.SaveChanges(acceptAllChangesOnSuccess);
  }

  public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
  {
    UpdateSysDates();
    return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
  }

  private void UpdateSysDates()
  {
    var now = DateTimeOffset.UtcNow;
    foreach (var entry in ChangeTracker.Entries<BaseEntity>())
    {
      if (entry.State == EntityState.Added)
      {
        entry.Entity.SysCreation = now;
        entry.Entity.SysModified = now;
      }
      else if (entry.State == EntityState.Modified)
      {
        entry.Entity.SysModified = now;
        // La data di creazione non si cambia mai, nemmeno per sbaglio.
        entry.Property(e => e.SysCreation).IsModified = false;
      }
    }
  }
}
