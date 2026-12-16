namespace SqlAtlas;

public static class ExecutionExtensions
{
    public static QueryResponse ToResponse(this Execution result) =>
        new(result.Spid, result.Transactions, result.Milliseconds, result.Affected, result.Messages,
            result.Plans, result.Grids.Select(g => g.ToResponse()), result.Error, result.Number, result.Line);
}