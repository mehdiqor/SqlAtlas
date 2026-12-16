using SqlAtlas.Framework.Utilities;

namespace SqlAtlas.Domain.Entities;

public sealed class Execution
{
    private Execution(int spid) => Spid = spid;
    public static Execution Create(int spid) => new(spid);
    public int Spid { get; }
    public int Transactions { get; set; }
    public long Milliseconds { get; set; }
    public int Affected { get; set; }
    public List<string> Messages { get; } = [];
    public List<string> Plans { get; } = [];
    public List<Grid> Grids { get; } = [];
    public string? Error { get; set; }
    public int? Number { get; set; }
    public int? Line { get; set; }

    public Grid AddGrid(string[] columns)
    {
        if (Grids.Count >= 30) throw new LabException(ErrorKeys.TooLarge);
        var grid = Grid.Create(columns);
        Grids.Add(grid);
        return grid;
    }
}

public sealed class Grid
{
    private Grid(string[] columns) => Columns = columns;
    public static Grid Create(string[] columns) => new(columns);
    public string[] Columns { get; }
    public List<object?[]> Rows { get; } = [];
    public bool Cut { get; set; }
}