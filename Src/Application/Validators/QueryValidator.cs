using FluentValidation;
namespace SqlAtlas;

public sealed class QueryValidator : AbstractValidator<QueryRequest>
{
    public QueryValidator()
    {
        RuleFor(x => x.Session).NotEmpty();
        RuleFor(x => x.Sql).NotEmpty().MaximumLength(100000);
    }
}