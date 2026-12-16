using SqlAtlas.Application.Contracts;
using SqlAtlas.Domain.Entities;

namespace SqlAtlas.Application.Interfaces;

public interface ILab
{
    Task<Execution> RunAsync(string database, QueryRequest request, CancellationToken ct);

    Task<Grid> SchemaAsync(string database, CancellationToken ct);

    Task ResetAsync(string database, CancellationToken ct);

    Task CloseAsync(Guid session);
}