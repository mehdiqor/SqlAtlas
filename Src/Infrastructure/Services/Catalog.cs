using System.Security.Cryptography;
using System.Text;
using Microsoft.Data.SqlClient;
using SqlAtlas.Framework.Utilities;

namespace SqlAtlas.Infrastructure.Services;

public sealed class Catalog(IConfiguration config, IWebHostEnvironment host, ILogger<Catalog> log)
{
    public static readonly string[] Names = ["SqlLearning", "NovaRetail", "PerformanceLab", "ConcurrencyLab", "ArchitectureLab"];
    public static string Resolve(string lab) => Names.Contains(lab) ? lab : throw new LabException(ErrorKeys.UnknownLab);
    private readonly string _secret = config["Atlas:Password"] ?? throw new LabException(ErrorKeys.Unavailable);
    private readonly string _server = config["Atlas:Server"] ?? "sql";

    private string StudentPassword(string lab) => "At9_" + Convert.ToHexString(HMACSHA256.HashData(
        Encoding.UTF8.GetBytes(_secret), Encoding.UTF8.GetBytes(lab)));

    private SqlConnection Connect(string database, string login, string password) =>
        new(new SqlConnectionStringBuilder
        {
            DataSource = _server, InitialCatalog = database, UserID = login, Password = password,
            TrustServerCertificate = true, Pooling = false, ConnectTimeout = 8, ConnectRetryCount = 0,
            ApplicationName = "SqlAtlas"
        }.ConnectionString);

    public SqlConnection Student(string lab) => Connect(Resolve(lab), "Student_" + lab, StudentPassword(lab));

    public async Task<string> ScriptAsync(string name, CancellationToken ct) =>
        await File.ReadAllTextAsync(Path.Combine(host.ContentRootPath, "Infrastructure", "ExplicitQueries", name + ".sql"), ct);

    private static async Task ExecuteAsync(SqlConnection db, string sql, CancellationToken ct)
    {
        await using var cmd = new SqlCommand(sql, db) { CommandTimeout = 300 };
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task PrepareAsync(string name, bool reset, CancellationToken ct)
    {
        var lab = Resolve(name);
        await using var db = Connect("master", "sa", _secret);
        await db.OpenAsync(ct);
        var login = "Student_" + lab;
        // Only allowlisted identifiers enter bootstrap SQL. Never pass editor text to this connection.
        await ExecuteAsync(db, $"""
                                IF SUSER_ID('{login}') IS NULL
                                    CREATE LOGIN [{login}] WITH PASSWORD='{StudentPassword(lab)}', CHECK_POLICY=OFF;
                                GRANT VIEW SERVER STATE TO [{login}];
                                """, ct);
        await using var exists = new SqlCommand($"SELECT CONVERT(int,DB_ID('{lab}'))", db);
        if (await exists.ExecuteScalarAsync(ct) is int)
        {
            await using var owner =
                new SqlCommand(
                    $"SELECT 1 FROM master.sys.databases WHERE name='{lab}' AND EXISTS (SELECT 1 FROM master.sys.extended_properties WHERE name='AtlasManaged_{lab}')",
                    db);
            if (await owner.ExecuteScalarAsync(ct) is not int) throw new LabException(ErrorKeys.Unavailable);
            if (!reset)
            {
                await using var ready = new SqlCommand($"SELECT 1 FROM [{lab}].sys.extended_properties WHERE name='AtlasReady'", db);
                if (await ready.ExecuteScalarAsync(ct) is int) return;
            }

            await ExecuteAsync(db, $"ALTER DATABASE [{lab}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{lab}];", ct);
        }

        log.LogInformation("Preparing {Lab}", lab);
        await ExecuteAsync(db,
            $"IF NOT EXISTS (SELECT 1 FROM sys.extended_properties WHERE name='AtlasManaged_{lab}') EXEC sys.sp_addextendedproperty N'AtlasManaged_{lab}',1",
            ct);
        await ExecuteAsync(db, $"CREATE DATABASE [{lab}]", ct);
        await ExecuteAsync(db, $"ALTER DATABASE [{lab}] SET RECOVERY SIMPLE;", ct);
        await db.ChangeDatabaseAsync(lab, ct);
        foreach (var script in lab switch
                 {
                     "NovaRetail" => new[] { "Retail" },
                     "PerformanceLab" => ["Course", "Performance"],
                     "ArchitectureLab" => ["Course", "Architecture"],
                     _ => ["Course"]
                 })
        foreach (var batch in Batches.Split(await ScriptAsync(script, ct)))
            await ExecuteAsync(db, batch.Text, ct);

        await ExecuteAsync(db, $"""
                                CREATE USER [{login}] FOR LOGIN [{login}] WITH DEFAULT_SCHEMA=dbo;
                                ALTER ROLE db_owner ADD MEMBER [{login}];
                                EXEC sys.sp_addextendedproperty N'AtlasReady',1;
                                """, ct);
        log.LogInformation("{Lab} ready", lab);
    }
}