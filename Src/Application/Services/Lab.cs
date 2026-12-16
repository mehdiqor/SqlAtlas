using Microsoft.Data.SqlClient;
namespace SqlAtlas;

// A tab owns a physical connection. Disconnect always rolls back uncommitted changes.
public sealed class Lab(Catalog catalog, QueryEngine engine) : BackgroundService, ILab
{
    private sealed class Slot(SqlConnection db, string name)
    {
        public SqlConnection Connection { get; } = db;
        public string Name { get; } = name;
        public DateTime Used { get; set; } = DateTime.UtcNow;
        public CancellationTokenSource? Running { get; set; }
        public TaskCompletionSource Finished { get; set; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    }

    private readonly Dictionary<Guid, Slot> slots = [];
    private readonly HashSet<string> resetting = [];
    private readonly Lock gate = new();

    public async Task<Execution> RunAsync(string database, QueryRequest request, CancellationToken ct)
    {
        Catalog.Resolve(database);
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
        limit.CancelAfter(TimeSpan.FromSeconds(45));
        Slot slot;
        lock (gate)
        {
            if (resetting.Contains(database)) throw new LabException(ErrorKeys.Busy);
            if (!slots.TryGetValue(request.Session, out var existing))
            {
                if (request.PreviousSpid.HasValue) throw new LabException(ErrorKeys.Expired);
                if (slots.Count >= 32) throw new LabException(ErrorKeys.Capacity);
                slots[request.Session] = existing = new Slot(catalog.Student(database), database);
            }
            slot = existing;
            if (slot.Running != null || slot.Name != database) throw new LabException(ErrorKeys.Busy);
            slot.Running = limit;
            slot.Finished = new(TaskCreationOptions.RunContinuationsAsynchronously);
        }
        var failed = true;
        try
        {
            if (slot.Connection.State == System.Data.ConnectionState.Closed)
                await slot.Connection.OpenAsync(limit.Token);
            var result = await engine.RunAsync(slot.Connection, request, limit.Token);
            failed = false;
            return result;
        }
        catch (Exception ex) when (limit.IsCancellationRequested || ex is SqlException { Number: -2 })
        {
            throw new LabException(ErrorKeys.Timeout);
        }
        finally
        {
            bool removed;
            lock (gate)
            {
                removed = !slots.ContainsValue(slot);
                if (failed && !removed) slots.Remove(request.Session);
                slot.Running = null;
                slot.Used = DateTime.UtcNow;
                slot.Finished.TrySetResult();
            }
            if (failed && !removed) await slot.Connection.DisposeAsync();
        }
    }

    public async Task CloseAsync(Guid session)
    {
        Slot? slot;
        Task? wait;
        lock (gate)
        {
            if (!slots.Remove(session, out slot)) return;
            wait = slot.Running == null ? null : slot.Finished.Task;
            slot.Running?.Cancel();
        }
        if (wait != null) await wait;
        await slot.Connection.DisposeAsync();
    }

    public async Task<Grid> SchemaAsync(string database, CancellationToken ct)
    {
        await using var db = catalog.Student(database);
        await db.OpenAsync(ct);
        var query = new QueryRequest(Guid.NewGuid(), "SET LOCK_TIMEOUT 1500; " + await catalog.ScriptAsync("Explorer", ct));
        var result = await engine.RunAsync(db, query, ct);
        return result.Grids.FirstOrDefault() ?? throw new LabException(ErrorKeys.Busy);
    }

    public async Task ResetAsync(string database, CancellationToken ct)
    {
        Catalog.Resolve(database);
        Guid[] keys;
        lock (gate)
        {
            if (!resetting.Add(database)) throw new LabException(ErrorKeys.Busy);
            keys = slots.Where(p => p.Value.Name == database).Select(p => p.Key).ToArray();
        }
        try
        {
            await Task.WhenAll(keys.Select(CloseAsync));
            await catalog.PrepareAsync(database, true, ct);
        }
        finally { lock (gate) resetting.Remove(database); }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            Guid[] expired;
            lock (gate) expired = slots.Where(s => s.Value.Running == null && s.Value.Used < DateTime.UtcNow.AddMinutes(-20)).Select(s => s.Key).ToArray();
            foreach (var key in expired) await CloseAsync(key);
        }
    }
}