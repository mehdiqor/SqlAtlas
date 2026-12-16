using System.Data;
using System.Diagnostics;
using System.Globalization;
using Microsoft.Data.SqlClient;
using SqlAtlas.Application.Contracts;
using SqlAtlas.Domain.Entities;
using SqlAtlas.Framework.Utilities;

namespace SqlAtlas.Infrastructure.Services;

public sealed class QueryEngine
{
    private static async Task ToggleAsync(SqlConnection db, QueryRequest query, bool enabled, CancellationToken ct)
    {
        if (!query.Plan && !query.Statistics) return;
        var mode = enabled ? "ON" : "OFF";
        var sql = (query.Plan ? $"SET STATISTICS XML {mode};" : "") +
                  (query.Statistics ? $"SET STATISTICS IO {mode}; SET STATISTICS TIME {mode};" : "");
        await using var cmd = new SqlCommand(sql, db);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public static async Task<Execution> RunAsync(SqlConnection db, QueryRequest query, CancellationToken ct)
    {
        var clock = Stopwatch.StartNew();
        var result = Execution.Create(db.ServerProcessId);
        int offset = 0, budget = 1_000_000;

        void OnMessage(object sender, SqlInfoMessageEventArgs args)
        {
            if (result.Messages.Count < 300) result.Messages.Add(args.Message[..Math.Min(4096, args.Message.Length)]);
        }

        db.InfoMessage += OnMessage;
        try
        {
            await ToggleAsync(db, query, true, ct);
            foreach (var batch in Batches.Split(query.Sql).ToArray())
            {
                offset = batch.Offset;
                await using var command = new SqlCommand(batch.Text, db);
                command.CommandTimeout = 45;
                await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SequentialAccess, ct);
                do
                {
                    if (reader.FieldCount == 0) continue;
                    if (reader.FieldCount > 256) throw new LabException(ErrorKeys.TooLarge);
                    var names = Enumerable.Range(0, reader.FieldCount).Select(reader.GetName).ToArray();
                    var plan = names.Length == 1 && names[0].StartsWith("Microsoft SQL Server 2005 XML Showplan", StringComparison.OrdinalIgnoreCase);
                    var grid = plan ? null : result.AddGrid(names);
                    while (await reader.ReadAsync(ct))
                    {
                        if (grid is null)
                        {
                            var xml = reader.GetString(0);
                            if (result.Plans.Count >= 12 || xml.Length > 2_000_000) throw new LabException(ErrorKeys.TooLarge);
                            result.Plans.Add(xml);
                            continue;
                        }

                        if (grid.Rows.Count >= 1000 || budget <= 0)
                        {
                            grid.Cut = true;
                            continue;
                        }

                        var row = new object?[names.Length];
                        for (int i = 0; i < row.Length; i++)
                        {
                            var value = reader.GetValue(i);
                            row[i] = value switch
                            {
                                DBNull => null,
                                byte[] bytes => "0x" + Convert.ToHexString(bytes.AsSpan(0, Math.Min(bytes.Length, 4096))),
                                DateTime dt => dt.ToString("yyyy-MM-dd HH:mm:ss.fffffff", CultureInfo.InvariantCulture),
                                long or decimal or TimeSpan or Guid => Convert.ToString(value, CultureInfo.InvariantCulture),
                                string s when s.Length > 8192 => s[..8192] + "…",
                                _ => value
                            };
                            budget -= 8 + (row[i]?.ToString()?.Length ?? 0);
                        }

                        grid.Rows.Add(row);
                    }
                } while (await reader.NextResultAsync(ct));

                result.Affected += Math.Max(0, reader.RecordsAffected);
            }
        }
        catch (SqlException ex) when (ex.Number != -2 && db.State == ConnectionState.Open && !ct.IsCancellationRequested)
        {
            result.Number = ex.Number;
            result.Line = offset + ex.LineNumber;
            result.Error = ex.Message;
        }
        finally
        {
            db.InfoMessage -= OnMessage;
        }

        await ToggleAsync(db, query, false, ct);
        await using var status = new SqlCommand("SELECT @@TRANCOUNT", db);
        result.Transactions = Convert.ToInt32(await status.ExecuteScalarAsync(ct));
        result.Milliseconds = clock.ElapsedMilliseconds;
        return result;
    }
}