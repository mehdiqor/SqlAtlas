using FluentValidation;
using SqlAtlas;

if (args.Contains("--probe"))
{
    using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(4) };
    using var response = await client.GetAsync("http://127.0.0.1:8080/health");
    Environment.ExitCode = response.IsSuccessStatusCode ? 0 : 1;
    return;
}
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddSingleton<IValidator<QueryRequest>, QueryValidator>();
builder.Services.AddSingleton<Catalog>();
builder.Services.AddSingleton<QueryEngine>();
builder.Services.AddSingleton<Lab>();
builder.Services.AddSingleton<ILab>(s => s.GetRequiredService<Lab>());
builder.Services.AddHostedService(s => s.GetRequiredService<Lab>());
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 512000);
var app = builder.Build();
var catalog = app.Services.GetRequiredService<Catalog>();
foreach (var name in Catalog.Names)
    await catalog.PrepareAsync(name, false, app.Lifetime.ApplicationStopping);

app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    if (ctx.Request.Path.StartsWithSegments("/api") &&
        (ctx.Request.Headers["X-Atlas"] != "studio" ||
        (ctx.Request.Headers.Origin.Count > 0 && ctx.Request.Headers.Origin != $"{ctx.Request.Scheme}://{ctx.Request.Host}")))
    {
        ctx.Response.StatusCode = 403;
        return;
    }
    try { await next(); }
    catch (Exception ex) when (!ctx.Response.HasStarted && !ctx.RequestAborted.IsCancellationRequested)
    {
        var key = ex is LabException le ? le.Key : ErrorKeys.Unavailable;
        if (key == ErrorKeys.Unavailable) app.Logger.LogError(ex, "Lab operation failed");
        ctx.Response.StatusCode = key switch { ErrorKeys.Invalid or ErrorKeys.UnknownLab or ErrorKeys.TooLarge => 400, ErrorKeys.Unavailable => 503, _ => 409 };
        await ctx.Response.WriteAsJsonAsync(new { error = ctx.Request.Headers.AcceptLanguage.ToString().StartsWith("en", StringComparison.OrdinalIgnoreCase) ? key.English() : key.Text() });
    }
});
app.UseWebSockets();
app.MapGet("/activity", ActivityStream.StreamAsync);
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapOpenApi();
app.MapGet("/health", () => Results.Ok(Catalog.Names));
app.MapControllers();
await app.RunAsync();