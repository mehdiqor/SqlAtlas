using FluentValidation;
using SqlAtlas.Application.Contracts;

namespace SqlAtlas.Application.Validators;

public sealed class QueryValidator : AbstractValidator<QueryRequest>
{
    public QueryValidator()
    {
        RuleFor(x => x.Session).NotEmpty();
        RuleFor(x => x.Sql).NotEmpty().MaximumLength(100000);
    }
}