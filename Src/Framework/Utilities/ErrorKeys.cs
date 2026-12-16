namespace SqlAtlas.Framework.Utilities;

public enum ErrorKeys
{
    Invalid,
    Busy,
    Capacity,
    Expired,
    Timeout,
    TooLarge,
    Unavailable,
    UnknownLab
}

public static class ErrorMessagesFa
{
    public static string Text(this ErrorKeys key) => key switch
    {
        ErrorKeys.Invalid => "شناسهٔ نشست و متن دستور تا ۱۰۰ هزار نویسه لازم است.",
        ErrorKeys.Busy => "نشست مشغول است. اجرای قبلی را متوقف کنید.",
        ErrorKeys.Capacity => "سقف نشست‌های فعال پر شده است. یک تب را ببندید.",
        ErrorKeys.Expired => "نشست بسته شده و تراکنش باز برگشته است. دوباره اجرا کنید.",
        ErrorKeys.Timeout => "مهلت اجرا تمام شد. نشست بسته و تراکنش باز برگردانده شد.",
        ErrorKeys.TooLarge => "خروجی یا تعداد دسته‌ها بیش از حد مجاز است. دامنهٔ دستور را کوچک کنید.",
        ErrorKeys.UnknownLab => "پایگاه داده در فهرست آزمایشگاه نیست.",
        _ => "اتصال به آزمایشگاه برقرار نشد. وضعیت سرویس را بررسی کنید."
    };
}

public sealed class LabException(ErrorKeys key) : Exception(key.Text())
{
    public ErrorKeys Key { get; } = key;
}

public static class ErrorMessagesEn
{
    public static string English(this ErrorKeys key) => key switch
    {
        ErrorKeys.Invalid => "Provide a valid session ID and up to 100,000 characters of SQL.",
        ErrorKeys.Busy => "This session is busy. Stop the previous query first.",
        ErrorKeys.Capacity => "The session limit has been reached. Close a tab to continue.",
        ErrorKeys.Expired => "The session expired and open transactions rolled back. Run the query again.",
        ErrorKeys.Timeout => "The query timed out. The session closed and open transactions rolled back.",
        ErrorKeys.TooLarge => "Reduce the number of batches or the size of the result.",
        ErrorKeys.UnknownLab => "Choose a database from the lab list.",
        _ => "Could not reach the lab. Check service health."
    };
}