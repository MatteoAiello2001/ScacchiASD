using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScacchiASD.Api.Migrations
{
  /// <summary>
  /// Nomi in inglese: la tabella Soci diventa Members e le sue colonne prendono il nome inglese.
  /// Scritta a mano: EF, cambiando anche il nome della classe, cancellerebbe la tabella e ne creerebbe
  /// una nuova. Qui si cambiano solo i nomi: righe, tipi, ordine delle colonne e contatore degli Id
  /// restano com'erano.
  /// Eccezione alla regola "le migration aggiungono soltanto" (vedi CLAUDE.md): tra questo passo e la
  /// pubblicazione dell'app la versione vecchia non trova piu' la tabella e il form da' errore.
  /// </summary>
  public partial class EnglishNames : Migration
  {
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
      // Prima gli indici: SQL Server non rinomina una colonna usata nel filtro di un indice.
      migrationBuilder.DropIndex(name: "IX_Soci_Email_DataCreazione", table: "Soci");
      migrationBuilder.DropIndex(name: "IX_Soci_ImprontaCodiceConferma", table: "Soci");

      migrationBuilder.RenameTable(name: "Soci", newName: "Members");
      migrationBuilder.Sql("EXEC sp_rename N'[PK_Soci]', N'PK_Members', N'OBJECT';");

      migrationBuilder.RenameColumn(name: "DataCreazione", table: "Members", newName: "SysCreation");
      migrationBuilder.RenameColumn(name: "DataModifica", table: "Members", newName: "SysModified");
      migrationBuilder.RenameColumn(name: "Nome", table: "Members", newName: "FullName");
      migrationBuilder.RenameColumn(name: "EmailConfermata", table: "Members", newName: "IsEmailConfirmed");
      migrationBuilder.RenameColumn(name: "DataConferma", table: "Members", newName: "EmailConfirmationDate");
      migrationBuilder.RenameColumn(name: "ImprontaCodiceConferma", table: "Members", newName: "ConfirmationCodeHash");

      migrationBuilder.CreateIndex(
        name: "IX_Members_Email_SysCreation",
        table: "Members",
        columns: new[] { "Email", "SysCreation" });

      migrationBuilder.CreateIndex(
        name: "IX_Members_ConfirmationCodeHash",
        table: "Members",
        column: "ConfirmationCodeHash",
        unique: true,
        filter: "[ConfirmationCodeHash] IS NOT NULL");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
      migrationBuilder.DropIndex(name: "IX_Members_Email_SysCreation", table: "Members");
      migrationBuilder.DropIndex(name: "IX_Members_ConfirmationCodeHash", table: "Members");

      migrationBuilder.RenameColumn(name: "SysCreation", table: "Members", newName: "DataCreazione");
      migrationBuilder.RenameColumn(name: "SysModified", table: "Members", newName: "DataModifica");
      migrationBuilder.RenameColumn(name: "FullName", table: "Members", newName: "Nome");
      migrationBuilder.RenameColumn(name: "IsEmailConfirmed", table: "Members", newName: "EmailConfermata");
      migrationBuilder.RenameColumn(name: "EmailConfirmationDate", table: "Members", newName: "DataConferma");
      migrationBuilder.RenameColumn(name: "ConfirmationCodeHash", table: "Members", newName: "ImprontaCodiceConferma");

      migrationBuilder.Sql("EXEC sp_rename N'[PK_Members]', N'PK_Soci', N'OBJECT';");
      migrationBuilder.RenameTable(name: "Members", newName: "Soci");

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
  }
}
