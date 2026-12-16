using SqlAtlas.Application.Contracts;
using SqlAtlas.Domain.Entities;

namespace SqlAtlas.Framework.Extensions;

public static class ExecutionExtensions
{
    public static QueryResponse ToResponse(this Execution result)
    {
        return new QueryResponse(
            result.Spid,
            result.Transactions,
            result.Milliseconds,
            result.Affected,
            result.Messages,
            result.Plans,
            result.Grids.Select(g => g.ToResponse()),
            result.Error,
            result.Number,
            result.Line);
    }
}