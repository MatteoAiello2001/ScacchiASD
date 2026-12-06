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
      entity.HasIndex(s => new { s.Email, s.DataRichiesta });
    });
  }
}
