using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using SqlAtlas.Application.Contracts;
using SqlAtlas.Application.Interfaces;
using SqlAtlas.Framework.Extensions;
using SqlAtlas.Framework.Utilities;

namespace SqlAtlas.Framework.Controllers;

[ApiController, Route("api")]
[ProducesResponseType(400), ProducesResponseType(409), ProducesResponseType(503)]
public sealed class LabController(ILab lab, IValidator<QueryRequest> validator, IHostApplicationLifetime lifetime) : ControllerBase
{
    [HttpPost("{database}/execute")]
    [EndpointSummary("Execute T-SQL"),
     EndpointDescription("Reuse a tab session across GO batches. Returns SQL errors with batch-adjusted line numbers.")]
    [ProducesResponseType<QueryResponse>(200)]
    public async Task<IActionResult> Execute(string database, QueryRequest request, CancellationToken ct)
    {
        return !(await validator.ValidateAsync(request, ct)).IsValid
            ? throw new LabException(ErrorKeys.Invalid)
            : Ok((await lab.RunAsync(database, request, ct)).ToResponse());
    }

    [HttpGet("{database}/schema")]
    [EndpointSummary("Inspect schema"), EndpointDescription("List columns, relationships, indexes and programmable objects.")]
    [ProducesResponseType<GridResponse>(200)]
    public async Task<IActionResult> Schema(string database, CancellationToken ct)
    {
        return Ok((await lab.SchemaAsync(database, ct)).ToResponse());
    }

    [HttpDelete("sessions/{session:guid}")]
    [EndpointSummary("Close a tab"), EndpointDescription("Cancel its running command and roll back any open transaction.")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Close(Guid session)
    {
        await lab.CloseAsync(session);
        return NoContent();
    }

    [HttpPost("{database}/reset")]
    [EndpointSummary("Rebuild a lab"), EndpointDescription("Disconnect all tabs for this database and restore its initial dataset.")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Reset(string database)
    {
        await lab.ResetAsync(database, lifetime.ApplicationStopping);
        return NoContent();
    }
}