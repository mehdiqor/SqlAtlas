using System.Net.WebSockets;
using System.Text.Json;
using SqlAtlas.Application.Contracts;
using SqlAtlas.Infrastructure.Services;

namespace SqlAtlas.Framework.Extensions;

public static class ActivityStream
{
    // A read-only connection remains independent of blocked student tabs.
    public static async Task StreamAsync(HttpContext context, Catalog catalog)
    {
        if (!context.WebSockets.IsWebSocketRequest ||
            context.Request.Headers.Origin != $"{context.Request.Scheme}://{context.Request.Host}")
        {
            context.Response.StatusCode = 403;
            return;
        }

        using var socket = await context.WebSockets.AcceptWebSocketAsync();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted);
        timeout.CancelAfter(TimeSpan.FromMinutes(10));
        var ct = timeout.Token;
        try
        {
            await using var db = catalog.Student("SqlLearning");
            await db.OpenAsync(ct);
            var statement = new QueryRequest(Guid.NewGuid(), await catalog.ScriptAsync("Activity", ct));
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(1));
            var receive = socket.ReceiveAsync(new ArraySegment<byte>(new byte[128]), ct);
            do
            {
                if (receive.IsCompleted) break;
                var activity = await QueryEngine.RunAsync(db, statement, ct);
                var data = JsonSerializer.SerializeToUtf8Bytes(activity.Grids.FirstOrDefault()?.Rows);
                await socket.SendAsync(data.AsMemory(), WebSocketMessageType.Text, true, ct);
            }
            while (await timer.WaitForNextTickAsync(ct));
            await socket.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, null, ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested) { }
        catch (WebSocketException) { }
    }
}