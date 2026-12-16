namespace SqlAtlas;

public enum ErrorKeys { Invalid, Busy, Capacity, Expired, Timeout, TooLarge, Unavailable, UnknownLab }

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