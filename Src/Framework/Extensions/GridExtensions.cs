using SqlAtlas.Application.Contracts;
using SqlAtlas.Domain.Entities;

namespace SqlAtlas.Framework.Extensions;

public static class GridExtensions
{
    public static GridResponse ToResponse(this Grid grid)
    {
        return new GridResponse(grid.Columns, grid.Rows, grid.Cut);
    }
}