namespace SqlAtlas;

public static class GridExtensions
{
    public static GridResponse ToResponse(this Grid grid) => new(grid.Columns, grid.Rows, grid.Cut);
}