namespace SqlAtlas;

public sealed record QueryRequest(Guid Session, string Sql, bool Plan = false, bool Statistics = false, int? PreviousSpid = null);
public sealed record QueryResponse(int Spid, int Transactions, long Time, int Affected, List<string> Messages,
    List<string> Plans, IEnumerable<GridResponse> Results, string? Error, int? Number, int? Line);
public sealed record GridResponse(string[] Cols, List<object?[]> Rows, bool Cut);