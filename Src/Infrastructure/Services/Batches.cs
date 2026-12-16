using System.Text;
using System.Text.RegularExpressions;
using SqlAtlas.Framework.Utilities;

namespace SqlAtlas.Infrastructure.Services;

// GO is a client separator. Quoted newlines and nested comments are legal in T-SQL.
public static partial class Batches
{
    [GeneratedRegex(@"^\s*GO(?:\s+(\d+))?\s*(?:--.*)?$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Separator();

    public static IEnumerable<(string Text, int Offset)> Split(string script)
    {
        var buffer = new StringBuilder();
        var quote = '\0';
        int depth = 0, offset = 0, number = 0, total = 0;
        using var reader = new StringReader(script);
        while (reader.ReadLine() is { } line)
        {
            number++;
            if (depth == 0 && quote == '\0' && Separator().Match(line) is { Success: true } match)
            {
                var count = 1;
                if (match.Groups[1].Success && !int.TryParse(match.Groups[1].Value, out count))
                    throw new LabException(ErrorKeys.TooLarge);
                if (count < 1 || count > 100 - total) throw new LabException(ErrorKeys.TooLarge);
                var sql = buffer.ToString();
                if (!string.IsNullOrWhiteSpace(sql))
                    for (int n = 0; n < count; n++)
                        yield return (sql, offset);
                total += count;
                buffer.Clear();
                offset = number;
                continue;
            }

            buffer.AppendLine(line);
            for (int i = 0; i < line.Length; i++)
            {
                var c = line[i];
                var next = i + 1 < line.Length ? line[i + 1] : '\0';
                if (quote != '\0')
                {
                    if (c == quote && next == quote) i++;
                    else if (c == quote) quote = '\0';
                }
                else if (c == '/' && next == '*')
                {
                    depth++;
                    i++;
                }
                else if (depth > 0)
                {
                    if (c == '*' && next == '/')
                    {
                        depth--;
                        i++;
                    }
                }
                else if (c == '-' && next == '-') break;
                else if (c is '\'' or '"' or '[') quote = c == '[' ? ']' : c;
            }
        }

        if (!string.IsNullOrWhiteSpace(buffer.ToString())) yield return (buffer.ToString(), offset);
    }
}