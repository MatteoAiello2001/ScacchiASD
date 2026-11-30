using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScacchiASD.Api.Migrations
{
  /// <inheritdoc />
  public partial class EmailSocio : Migration
  {
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
      migrationBuilder.AddColumn<string>(
          name: "Email",
          table: "Soci",
          type: "nvarchar(254)",
          maxLength: 254,
          nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
      migrationBuilder.DropColumn(
          name: "Email",
          table: "Soci");
    }
  }
}
