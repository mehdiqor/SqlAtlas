namespace SqlAtlas.Application.Contracts;

public sealed record QueryRequest(
    Guid Session,
    string Sql,
    bool Plan = false,
    bool Statistics = false);

public sealed record QueryResponse(
    int Spid,
    int Transactions,
    long Time,
    int Affected,
    List<string> Messages,
    List<string> Plans,
    IEnumerable<GridResponse> Results,
    string? Error,
    int? Number,
    int? Line);

public sealed record GridResponse(
    string[] Cols,
    List<object?[]> Rows,
    bool Cut);