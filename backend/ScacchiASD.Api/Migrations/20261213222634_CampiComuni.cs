using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScacchiASD.Api.Migrations
{
  /// <summary>
  /// Campi comuni (EntitaBase) sulla tabella Soci: Id, DataCreazione e DataModifica come prime tre colonne.
  /// SQL Server non sa spostare le colonne di una tabella che esiste: la migration (scritta a mano)
  /// crea la tabella nuova nell'ordine giusto, ci copia i soci con gli stessi Id, toglie la vecchia e le
  /// da' il nome Soci. Gira tutta in una transazione: se qualcosa va storto non cambia niente.
  /// DataRichiesta sparisce: diventa DataCreazione.
  /// </summary>
  public partial class CampiComuni : Migration
  {
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
      migrationBuilder.Sql("""
        CREATE TABLE [Soci_Nuova] (
          [Id] int IDENTITY(1,1) NOT NULL,
          [DataCreazione] datetimeoffset NOT NULL DEFAULT (SYSDATETIMEOFFSET()),
          [DataModifica] datetimeoffset NOT NULL DEFAULT (SYSDATETIMEOFFSET()),
          [Nome] nvarchar(200) NOT NULL,
          [Email] nvarchar(254) NULL,
          [EmailConfermata] bit NOT NULL DEFAULT (CAST(0 AS bit)),
          [DataConferma] datetimeoffset NULL,
          [ImprontaCodiceConferma] nchar(64) NULL,
          CONSTRAINT [PK_Soci_Nuova] PRIMARY KEY ([Id])
        );
        """);

      // Copia dei soci con gli stessi Id. Date: la creazione e' la vecchia DataRichiesta, l'ultima
      // modifica la conferma dell'email (se c'e'); per i soci inseriti prima della conferma dell'email
      // non si sa, quindi la data di questo aggiornamento.
      // Il contatore degli Id riparte da dove era (non si riusano gli Id di soci cancellati).
      migrationBuilder.Sql("""
        DECLARE @ultimoId bigint = CAST((SELECT [last_value] FROM sys.identity_columns
          WHERE [object_id] = OBJECT_ID(N'[Soci]')) AS bigint);

        SET IDENTITY_INSERT [Soci_Nuova] ON;
        INSERT INTO [Soci_Nuova] ([Id], [DataCreazione], [DataModifica], [Nome], [Email],
          [EmailConfermata], [DataConferma], [ImprontaCodiceConferma])
        SELECT [Id],
          COALESCE([DataRichiesta], SYSDATETIMEOFFSET()),
          COALESCE([DataConferma], [DataRichiesta], SYSDATETIMEOFFSET()),
          [Nome], [Email], [EmailConfermata], [DataConferma], [ImprontaCodiceConferma]
        FROM [Soci];
        SET IDENTITY_INSERT [Soci_Nuova] OFF;

        -- Tabella vuota: il prossimo Id e' il valore dato; con righe: il valore dato + 1.
        IF @ultimoId IS NOT NULL
        BEGIN
          IF EXISTS (SELECT 1 FROM [Soci_Nuova])
            DBCC CHECKIDENT (N'[Soci_Nuova]', RESEED, @ultimoId);
          ELSE
          BEGIN
            SET @ultimoId = @ultimoId + 1;
            DBCC CHECKIDENT (N'[Soci_Nuova]', RESEED, @ultimoId);
          END
        END
        """);

      migrationBuilder.Sql("DROP TABLE [Soci];");
      migrationBuilder.Sql("EXEC sp_rename N'[Soci_Nuova]', N'Soci';");
      migrationBuilder.Sql("EXEC sp_rename N'[PK_Soci_Nuova]', N'PK_Soci', N'OBJECT';");

      migrationBuilder.CreateIndex(
          name: "IX_Soci_Email_DataCreazione",
          table: "Soci",
          columns: new[] { "Email", "DataCreazione" });

      migrationBuilder.CreateIndex(
          name: "IX_Soci_ImprontaCodiceConferma",
          table: "Soci",
          column: "ImprontaCodiceConferma",
          unique: true,
          filter: "[ImprontaCodiceConferma] IS NOT NULL");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
      // Ritorno alla versione prima (ConfermaEmail): DataRichiesta torna e prende DataCreazione.
      // L'ordine delle colonne non si ripristina: non serve per far funzionare la versione prima.
      migrationBuilder.DropIndex(
          name: "IX_Soci_Email_DataCreazione",
          table: "Soci");

      migrationBuilder.AddColumn<DateTimeOffset>(
          name: "DataRichiesta",
          table: "Soci",
          type: "datetimeoffset",
          nullable: true);

      migrationBuilder.Sql("UPDATE [Soci] SET [DataRichiesta] = [DataCreazione];");

      migrationBuilder.DropColumn(
          name: "DataCreazione",
          table: "Soci");

      migrationBuilder.DropColumn(
          name: "DataModifica",
          table: "Soci");

      migrationBuilder.CreateIndex(
          name: "IX_Soci_Email_DataRichiesta",
          table: "Soci",
          columns: new[] { "Email", "DataRichiesta" });
    }
  }
}
