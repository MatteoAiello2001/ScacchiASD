using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScacchiASD.Api.Migrations
{
  /// <inheritdoc />
  public partial class ConfermaEmail : Migration
  {
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
      migrationBuilder.AddColumn<DateTimeOffset>(
          name: "DataConferma",
          table: "Soci",
          type: "datetimeoffset",
          nullable: true);

      migrationBuilder.AddColumn<DateTimeOffset>(
          name: "DataRichiesta",
          table: "Soci",
          type: "datetimeoffset",
          nullable: true);

      migrationBuilder.AddColumn<bool>(
          name: "EmailConfermata",
          table: "Soci",
          type: "bit",
          nullable: false,
          defaultValue: false);

      migrationBuilder.AddColumn<string>(
          name: "ImprontaCodiceConferma",
          table: "Soci",
          type: "nchar(64)",
          fixedLength: true,
          maxLength: 64,
          nullable: true);

      migrationBuilder.CreateIndex(
          name: "IX_Soci_Email_DataRichiesta",
          table: "Soci",
          columns: new[] { "Email", "DataRichiesta" });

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
      migrationBuilder.DropIndex(
          name: "IX_Soci_Email_DataRichiesta",
          table: "Soci");

      migrationBuilder.DropIndex(
          name: "IX_Soci_ImprontaCodiceConferma",
          table: "Soci");

      migrationBuilder.DropColumn(
          name: "DataConferma",
          table: "Soci");

      migrationBuilder.DropColumn(
          name: "DataRichiesta",
          table: "Soci");

      migrationBuilder.DropColumn(
          name: "EmailConfermata",
          table: "Soci");

      migrationBuilder.DropColumn(
          name: "ImprontaCodiceConferma",
          table: "Soci");
    }
  }
}
