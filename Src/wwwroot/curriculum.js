const chapters = [
        {
            name: "Advanced Querying",
            lessons: [
                {
                    title: "CTE",
                    fa: "یک پرس‌وجوی طولانی را به چند مرحله نام‌گذاری‌شده تقسیم کن تا خواندن و تغییر دادن آن آسان‌تر شود. مانند این است که ابتدا فهرست سفارش‌های گران را آماده کنی و سپس روی همان فهرست گزارش بگیری.",
                    tech: "A named result expression scoped to one statement. It is not automatically materialized or indexed; repeated references can cause repeated work.",
                    sql: ";WITH Expensive AS (\n    SELECT * FROM Orders WHERE Amount >= 500\n)\nSELECT CustomerId, COUNT(*) AS Total\nFROM Expensive GROUP BY CustomerId;",
                    out: "Only orders of at least 500 contribute to each customer's count.",
                    q: "آیا نتیجه این عبارت به‌صورت خودکار در یک جدول فیزیکی ذخیره می‌شود؟",
                    a: "No. Use a temporary table if materialization and reuse are needed.",
                    priority: true,
                    id: "1-1",
                },
                {
                    title: "Recursive CTE",
                    fa: "وقتی تعداد سطوح یک درخت را نمی‌دانی، از ریشه شروع کن و در هر مرحله فرزندان مرحله قبل را پیدا کن. برای تجهیزات صنعتی، این یعنی پیدا کردن همه اجزای یک دستگاه بدون دانستن عمق درخت.",
                    tech: "Anchor member runs first; recursive member consumes the previous iteration. UNION ALL combines results. Default recursion limit is 100; cycles must be prevented.",
                    sql: ";WITH Tree AS (\n SELECT Id, ParentId, 0 AS Depth FROM Assets WHERE Id = 1\n UNION ALL\n SELECT a.Id, a.ParentId, t.Depth + 1\n FROM Assets a JOIN Tree t ON a.ParentId = t.Id\n)\nSELECT * FROM Tree OPTION (MAXRECURSION 100);",
                    out: "Root (1) → children (2, 3) → grandchildren (4, 5) → leaf (6).",
                    q: "اگر یک گره به جد خود اشاره کند چه می‌شود؟",
                    a: "A cycle can repeat rows until MAXRECURSION fails. Validate the tree or track visited IDs.",
                    priority: true,
                    id: "1-2",
                },
                {
                    title: "Window Functions",
                    fa: "گاهی می‌خواهی رتبه یا جمع تجمعی را کنار هر رکورد ببینی، بدون اینکه رکوردهای اصلی از بین بروند. برخلاف گروه‌بندی معمولی، هر سفارش همچنان در خروجی باقی می‌ماند.",
                    tech: "OVER defines a partition, ordering and optionally a frame. ROW_NUMBER ranks rows; SUM OVER can compute a running total. Use deterministic tie breakers.",
                    sql: "SELECT Id, CustomerId, Amount,\n ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY Amount DESC, Id) AS RankNo,\n SUM(Amount) OVER (PARTITION BY CustomerId ORDER BY Id\n ROWS UNBOUNDED PRECEDING) AS RunningTotal\nFROM Orders;",
                    out: "Customer 1 amounts 120, 600, 80 → running totals 120, 720, 800 (ordered by ID).",
                    q: "چطور بدون حذف سفارش‌ها مجموع تجمعی هر مشتری را حساب می‌کنی؟",
                    a: "SUM(Amount) OVER (PARTITION BY CustomerId ORDER BY Id ROWS UNBOUNDED PRECEDING).",
                    priority: true,
                    id: "1-3",
                },
                {
                    title: "CROSS APPLY",
                    fa: "فرض کن برای هر مشتری فقط آخرین سفارش او را می‌خواهی. به جای چند درخواست جدا، یک عبارت وابسته به مشتری می‌نویسی و مشتریانی که هیچ سفارشی ندارند کنار گذاشته می‌شوند.",
                    tech: "Evaluates a right-side table expression correlated with the left input. Rows with an empty right result are excluded. The optimizer may transform the physical execution.",
                    sql: "SELECT c.Id, c.Name, o.Id AS OrderId\nFROM Customers c\nCROSS APPLY (\n SELECT TOP (1) Id FROM Orders\n WHERE CustomerId = c.Id ORDER BY CreatedAt DESC, Id DESC\n) o;",
                    out: "Customers with orders appear once; customer 4 is omitted.",
                    q: "اگر مشتری هیچ سفارشی نداشته باشد چه اتفاقی می‌افتد؟",
                    a: "CROSS APPLY omits that customer.",
                    priority: true,
                    id: "1-4",
                },
                {
                    title: "OUTER APPLY",
                    fa: "اگر همان گزارش را بخواهی اما مشتری بدون سفارش هم باید در نتیجه دیده شود، از این روش استفاده کن. ستون‌های سفارش برای چنین مشتری‌ای خالی خواهند بود.",
                    tech: "Preserves every left-side row even if the correlated right expression returns no rows; unmatched right columns are NULL.",
                    sql: "SELECT c.Name, o.Id AS OrderId\nFROM Customers c\nOUTER APPLY (\n SELECT TOP (1) Id FROM Orders\n WHERE CustomerId = c.Id ORDER BY CreatedAt DESC, Id DESC\n) o;",
                    out: "Customer 4 appears with OrderId = NULL.",
                    q: "کدام روش مشتری بدون سفارش را حفظ می‌کند؟",
                    a: "OUTER APPLY.",
                    priority: true,
                    id: "1-5",
                },
                {
                    title: "PIVOT / UNPIVOT",
                    fa: "در گزارش فروش ممکن است بخواهی وضعیت سفارش‌ها را به ستون‌های جدا تبدیل کنی تا مقایسه آسان شود. عملیات معکوس، ستون‌های جدا را دوباره به سطر تبدیل می‌کند.",
                    tech: "PIVOT aggregates values into named columns. UNPIVOT rotates columns into rows, but cannot undo lost aggregation and drops NULL values.",
                    sql: "SELECT CustomerId, [Paid], [Pending]\nFROM (SELECT CustomerId, Status, Amount FROM Orders) s\nPIVOT (SUM(Amount) FOR Status IN ([Paid], [Pending])) p;\n\nSELECT CustomerId, Status, Amount\nFROM (VALUES (1, 200, 80)) v(CustomerId, Paid, Pending)\nUNPIVOT (Amount FOR Status IN ([Paid], [Pending])) u;",
                    out: "Customer 1 → Paid = 720, Pending = 80. Unpivot example → two status rows.",
                    q: "آیا تبدیل معکوس همیشه سفارش‌های اولیه را بازیابی می‌کند؟",
                    a: "No. Aggregation loses detail and UNPIVOT omits NULLs.",
                    priority: false,
                    id: "1-6",
                },
                {
                    title: "Correlated Subquery",
                    fa: "گاهی پاسخ یک زیرپرس‌وجو برای هر سطر متفاوت است. برای مثال، می‌خواهی سفارش‌هایی را پیدا کنی که از میانگین سفارش‌های همان مشتری گران‌ترند.",
                    tech: "The inner expression references an outer row. SQL Server can decorrelate some subqueries; do not assume one physical execution per row.",
                    sql: "SELECT o.Id, o.Amount FROM Orders o\nWHERE o.Amount > (\n SELECT AVG(i.Amount) FROM Orders i\n WHERE i.CustomerId = o.CustomerId\n);",
                    out: "Order 2 (600) is above customer 1's average (266.67).",
                    q: "چرا میانگین همه مشتری‌ها برای این سؤال درست نیست؟",
                    a: "The average must be correlated with the current CustomerId.",
                    priority: false,
                    id: "1-7",
                },
                {
                    title: "Dynamic SQL",
                    fa: "وقتی ساختار دستور در زمان اجرا مشخص می‌شود، می‌توان متن دستور را ساخت و اجرا کرد. مقادیر ورودی را مستقیماً به متن نچسبان؛ این کار امنیت و استفاده مجدد از برنامه اجرا را خراب می‌کند.",
                    tech: "Use sp_executesql with bound parameters. Identifiers cannot be parameters; validate against an allowlist and use QUOTENAME for them.",
                    sql: "DECLARE @sql nvarchar(max) =\n N'SELECT * FROM Orders WHERE CustomerId = @id';\nEXEC sys.sp_executesql @sql, N'@id int', @id = 1;",
                    out: "Returns customer 1 orders without concatenating the value.",
                    q: "برای جلوگیری از تزریق دستور، شناسه مشتری را چطور ارسال می‌کنی؟",
                    a: "Bind it as a parameter to sp_executesql.",
                    priority: false,
                    id: "1-8",
                },
                {
                    title: "MERGE",
                    fa: "وقتی داده‌ای از سامانه دیگر می‌رسد، گاهی باید رکورد موجود را به‌روزرسانی کنی و اگر وجود ندارد آن را بسازی. این دستور چند نوع تغییر را در یک عبارت جمع می‌کند، ولی در کار هم‌زمان باید با احتیاط از آن استفاده شود.",
                    tech: "Matches source and target to perform INSERT, UPDATE or DELETE. Ensure unique source keys, appropriate concurrency controls and testing; separate DML can be simpler.",
                    sql: "MERGE dbo.Customers AS t\nUSING (VALUES (10, N'Dana')) AS s(Id, Name)\nON t.Id = s.Id\nWHEN MATCHED THEN UPDATE SET Name = s.Name\nWHEN NOT MATCHED THEN INSERT (Id, Name) VALUES (s.Id, s.Name);",
                    out: "Customer 10 is inserted if absent, or renamed if present.",
                    q: "آیا یک دستور ترکیبی به‌تنهایی همه مشکلات هم‌زمانی را حل می‌کند؟",
                    a: "No. Enforce unique keys and evaluate transaction isolation and concurrency.",
                    priority: false,
                    id: "1-9",
                },
                {
                    title: "GROUPING SETS",
                    fa: "فرض کن مدیر هم جمع فروش هر مشتری و هم جمع فروش هر وضعیت را می‌خواهد. به جای اجرای چند گزارش جدا، می‌توان هر شکل گروه‌بندی را در یک دستور تعریف کرد.",
                    tech: "Returns multiple grouping levels in one result. GROUPING identifies subtotal-generated NULLs versus real NULLs.",
                    sql: "SELECT CustomerId, Status, SUM(Amount) AS Total,\n GROUPING(CustomerId) AS IsCustomerTotal\nFROM Orders\nGROUP BY GROUPING SETS ((CustomerId), (Status), ());",
                    out: "Totals by customer, by status, and a grand total appear together.",
                    q: "چطور علاوه بر گروه‌ها مجموع کل را هم می‌گیری؟",
                    a: "Add the empty grouping set ().",
                    priority: false,
                    id: "1-10",
                },
                {
                    title: "ROLLUP / CUBE",
                    fa: "برای گزارش سلسله‌مراتبی ابتدا جمع هر زیرگروه، سپس گروه بالاتر و در نهایت کل را می‌خواهیم. اگر تمام ترکیب‌های ممکن از ابعاد گزارش لازم باشند، روش دوم مناسب‌تر است.",
                    tech: "ROLLUP(a,b) produces (a,b), (a), (). CUBE(a,b) also produces (b). Use GROUPING_ID to identify levels.",
                    sql: "SELECT CustomerId, Status, SUM(Amount) AS Total,\n GROUPING_ID(CustomerId, Status) AS LevelId\nFROM Orders GROUP BY ROLLUP(CustomerId, Status);\n-- Replace ROLLUP with CUBE for all combinations.",
                    out: "ROLLUP includes customer subtotals; CUBE also includes status subtotals.",
                    q: "برای جمع بر اساس وضعیت به تنهایی در کنار همه ترکیب‌ها کدام بهتر است؟",
                    a: "CUBE(CustomerId, Status).",
                    priority: false,
                    id: "1-11",
                },
            ],
        },
        {
            name: "Database Programmability",
            lessons: [
                {
                    title: "User-Defined Functions",
                    fa: "اگر یک محاسبه یا بازیابی داده را بارها تکرار می‌کنی، می‌توان آن را در یک تابع نام‌گذاری کرد. تابع ممکن است یک مقدار یا جدولی از سطرها را برگرداند، ولی برای تغییر مستقیم داده‌های اصلی ساخته نشده است.",
                    tech: "Scalar UDF returns a value; inline TVF returns one SELECT; multi-statement TVF fills a return table variable. Eligible scalar functions may inline on SQL Server 2019+ (compatibility 150+).",
                    sql: "CREATE OR ALTER FUNCTION dbo.AnnualSalary(@salary decimal(12,2))\nRETURNS decimal(14,2) AS\nBEGIN RETURN @salary * 12; END;\nGO\nSELECT dbo.AnnualSalary(5000);\nGO\nCREATE OR ALTER FUNCTION dbo.CustomerOrders(@id int)\nRETURNS TABLE AS RETURN (SELECT * FROM dbo.Orders WHERE CustomerId = @id);\nGO\nSELECT * FROM dbo.CustomerOrders(1);\nGO\nCREATE OR ALTER FUNCTION dbo.LargeOrders(@min decimal(12,2))\nRETURNS @Result TABLE (Id int, Amount decimal(12,2)) AS\nBEGIN\n INSERT @Result SELECT Id, Amount FROM dbo.Orders WHERE Amount >= @min;\n RETURN;\nEND;\nGO\nSELECT * FROM dbo.LargeOrders(500);",
                    out: "Scalar result: 60000.00; TVF result: customer 1's order rows.",
                    q: "برای تابع جدولی ساده‌ای که باید با پرس‌وجوی اصلی بهینه شود کدام نوع مناسب‌تر است؟",
                    a: "Inline table-valued function. Multi-statement TVFs have different estimation behavior.",
                    priority: true,
                    id: "2-1",
                },
                {
                    title: "Stored Procedures",
                    fa: "برای یک فرایند کامل مانند ثبت سفارش و بازگرداندن نتیجه، می‌توان دستورهای مورد نیاز را در دیتابیس نگهداری کرد. این روش قرارداد مشخصی میان برنامه و دیتابیس ایجاد می‌کند.",
                    tech: "Stored procedures support DML, transactions, output parameters and multiple result sets. They are executed with EXEC, not composed directly in SELECT.",
                    sql: "CREATE OR ALTER PROCEDURE dbo.GetOrders @CustomerId int AS\nBEGIN\n SET NOCOUNT ON;\n SELECT * FROM dbo.Orders WHERE CustomerId = @CustomerId;\nEND;\nGO\nEXEC dbo.GetOrders @CustomerId = 1;",
                    out: "Returns a result set for customer 1.",
                    q: "آیا می‌توان خروجی رویه را مانند یک تابع جدولی مستقیماً در بخش اتصال جداول به کار برد؟",
                    a: "No. Prefer a TVF for direct query composition.",
                    priority: false,
                    id: "2-2",
                },
                {
                    title: "Views",
                    fa: "اگر چند گزارش به یک ترکیب مشترک از جداول نیاز دارند، آن ترکیب را به شکل یک جدول مجازی تعریف کن. هر بار که از آن استفاده می‌کنی، تعریف آن در اجرای پرس‌وجو دخیل می‌شود.",
                    tech: "A regular view stores a query definition, not the result rows. It accepts no input parameters and does not guarantee output ordering.",
                    sql: "CREATE OR ALTER VIEW dbo.PaidOrders AS\nSELECT Id, CustomerId, Amount FROM dbo.Orders WHERE Status = 'Paid';\nGO\nSELECT * FROM dbo.PaidOrders WHERE Amount > 500;",
                    out: "Only paid orders above 500 are returned.",
                    q: "آیا یک نمای معمولی داده‌هایش را جداگانه ذخیره می‌کند؟",
                    a: "No; an indexed view is a special case.",
                    priority: false,
                    id: "2-3",
                },
                {
                    title: "Indexed Views",
                    fa: "برای بعضی گزارش‌های پرتکرار و پرهزینه، می‌توان نتیجه یک نما را به‌صورت فیزیکی نگه داشت. خواندن ممکن است سریع‌تر شود اما هر تغییر در جدول اصلی هزینه نگهداری این نتیجه را هم دارد.",
                    tech: "Requires SCHEMABINDING, required SET options, deterministic expressions and a unique clustered index first. Many query constructs are restricted.",
                    sql: "SET ANSI_NULLS ON;\nSET ANSI_PADDING ON;\nSET ANSI_WARNINGS ON;\nSET ARITHABORT ON;\nSET CONCAT_NULL_YIELDS_NULL ON;\nSET QUOTED_IDENTIFIER ON;\nSET NUMERIC_ROUNDABORT OFF;\nGO\nCREATE VIEW dbo.OrderTotals WITH SCHEMABINDING AS\nSELECT CustomerId, COUNT_BIG(*) AS N, SUM(Amount) AS Total\nFROM dbo.Orders GROUP BY CustomerId;\nGO\nCREATE UNIQUE CLUSTERED INDEX IX_OrderTotals ON dbo.OrderTotals(CustomerId);",
                    out: "Maintains one aggregate row per customer as underlying data changes.",
                    q: "آیا این روش برای جدولی با نوشتن بسیار زیاد همیشه بهتر است؟",
                    a: "No. Measure read savings against synchronous maintenance costs.",
                    priority: false,
                    id: "2-4",
                },
                {
                    title: "Triggers",
                    fa: "اگر لازم است هنگام تغییر داده عملی دیگری هم انجام شود، می‌توان آن را به رویداد جدول متصل کرد. مثلاً تغییر مبلغ سفارش را ثبت کن؛ دقت کن یک دستور ممکن است هم‌زمان چند سطر را تغییر دهد.",
                    tech: "DML triggers execute per statement, within the triggering transaction. inserted and deleted contain sets of rows, not just one row.",
                    sql: "CREATE OR ALTER TRIGGER dbo.tr_OrderAudit ON dbo.Orders\nAFTER UPDATE AS\nINSERT dbo.OrderAudit(OrderId, OldAmount, NewAmount)\nSELECT i.Id, d.Amount, i.Amount\nFROM inserted i JOIN deleted d ON i.Id = d.Id\nWHERE i.Amount <> d.Amount;\nGO",
                    out: "A multi-row UPDATE creates one audit row per changed amount.",
                    q: "چرا نباید در تابع رویداد فرض کنی فقط یک رکورد تغییر کرده؟",
                    a: "Triggers fire once per statement; inserted/deleted may contain many rows.",
                    priority: false,
                    id: "2-5",
                },
                {
                    title: "Computed Columns",
                    fa: "اگر یک مقدار همیشه از ستون‌های دیگر به دست می‌آید، بهتر است تعریف محاسبه را به خود جدول بسپاری. مثلاً مبلغ با مالیات بر اساس مبلغ پایه محاسبه می‌شود.",
                    tech: "A computed column is derived from an expression. PERSISTED stores the result; indexing depends on determinism, precision and other requirements.",
                    sql: "ALTER TABLE dbo.Orders ADD AmountWithTax AS\n (Amount * CAST(1.09 AS decimal(3,2))) PERSISTED;\nSELECT Amount, AmountWithTax FROM dbo.Orders;",
                    out: "Amount 100 → AmountWithTax 109.",
                    q: "آیا ستون محاسباتی همیشه روی دیسک ذخیره می‌شود؟",
                    a: "No. PERSISTED explicitly stores its computed value.",
                    priority: false,
                    id: "2-6",
                },
                {
                    title: "Temporary Tables",
                    fa: "برای پردازش چندمرحله‌ای، نتیجه میانی را در یک جدول موقت ذخیره کن تا بتوانی چند بار از آن استفاده کنی و حتی روی آن شاخص بسازی.",
                    tech: "Local #temp tables live in tempdb, usually scoped to the session (or creating procedure). They support indexes and statistics.",
                    sql: "SELECT Id, CustomerId, Amount INTO #LargeOrders\nFROM Orders WHERE Amount > 500;\nCREATE INDEX IX_LargeOrders ON #LargeOrders(CustomerId);\nSELECT * FROM #LargeOrders WHERE CustomerId = 1;\nDROP TABLE #LargeOrders;",
                    out: "Materializes the intermediate rows and indexes them for reuse.",
                    q: "برای نتیجه میانی بزرگ که چند بار خوانده می‌شود چه گزینه‌ای داری؟",
                    a: "A #temp table with an appropriate index.",
                    priority: false,
                    id: "2-7",
                },
                {
                    title: "Table Variables",
                    fa: "برای مجموعه کوچک و کوتاه‌عمر می‌توان متغیری با ساختار جدول تعریف کرد. این انتخاب برای حجم زیاد همیشه مناسب نیست، چون موتور اطلاعات آماری کمتری درباره داده‌های آن دارد.",
                    tech: "DECLARE @table defines a batch-scoped table variable, normally backed by tempdb. No column distribution statistics; deferred compilation can improve estimates at compatibility 150+.",
                    sql: "DECLARE @Ids TABLE (Id int PRIMARY KEY);\nINSERT @Ids VALUES (1), (3);\nSELECT o.* FROM Orders o JOIN @Ids i ON i.Id = o.Id;",
                    out: "Returns orders with IDs 1 and 3.",
                    q: "آیا متغیر جدولی الزاماً فقط در حافظه است؟",
                    a: "No. Ordinary table variables use tempdb storage as needed.",
                    priority: false,
                    id: "2-8",
                },
                {
                    title: "Table-Valued Parameters",
                    fa: "اگر برنامه صدها شناسه برای دیتابیس می‌فرستد، لازم نیست برای هر شناسه یک درخواست جدا بفرستد. یک نوع جدولی تعریف کن و همه شناسه‌ها را با یک فراخوانی ارسال کن.",
                    tech: "TVPs use a user-defined table type and READONLY procedure parameter. They are strongly typed and have no column statistics.",
                    sql: "CREATE TYPE dbo.IdList AS TABLE (Id int PRIMARY KEY);\nGO\nCREATE OR ALTER PROCEDURE dbo.GetOrdersByIds @Ids dbo.IdList READONLY AS\nSELECT o.* FROM dbo.Orders o JOIN @Ids i ON i.Id = o.Id;\nGO\nDECLARE @ids dbo.IdList; INSERT @ids VALUES (1), (3);\nEXEC dbo.GetOrdersByIds @Ids = @ids;",
                    out: "One call retrieves multiple IDs. In .NET use SqlParameter with SqlDbType.Structured and TypeName.",
                    q: "برای ارسال فهرست شناسه‌ها از برنامه، چه روشی نوع‌دار و گروهی است؟",
                    a: "A table-valued parameter.",
                    priority: true,
                    id: "2-9",
                },
                {
                    title: "Sequences",
                    fa: "گاهی شماره ترتیبی لازم است که وابسته به یک جدول نباشد. یک مولد مستقل بساز تا چند جدول یا فرایند بتوانند از آن شماره بگیرند؛ پیوستگی بدون فاصله را فرض نکن.",
                    tech: "A sequence generates numbers independently of a table. NEXT VALUE FOR consumes values outside transaction rollback; caching can introduce gaps.",
                    sql: "CREATE SEQUENCE dbo.TicketNumber AS bigint START WITH 1000 INCREMENT BY 1;\nSELECT NEXT VALUE FOR dbo.TicketNumber AS Ticket;",
                    out: "First allocation: 1000; next: 1001, assuming no concurrent allocation.",
                    q: "اگر تراکنش برگردانده شود آیا شماره مصرف‌شده دوباره برمی‌گردد؟",
                    a: "No. Sequence values are not rolled back.",
                    priority: false,
                    id: "2-10",
                },
                {
                    title: "Cursors",
                    fa: "گاهی واقعاً لازم است سطرها را یکی‌یکی پردازش کنی. با این حال برای محاسبات معمول بهتر است به موتور اجازه دهی همه سطرها را به صورت مجموعه‌ای پردازش کند.",
                    tech: "A cursor fetches one row at a time. LOCAL FAST_FORWARD is read-only and forward-only. Set-based DML is often faster and simpler.",
                    sql: "DECLARE @id int;\nDECLARE cur CURSOR LOCAL FAST_FORWARD FOR SELECT Id FROM Orders;\nOPEN cur; FETCH NEXT FROM cur INTO @id;\nWHILE @@FETCH_STATUS = 0\nBEGIN\n PRINT @id; FETCH NEXT FROM cur INTO @id;\nEND;\nCLOSE cur; DEALLOCATE cur;",
                    out: "Prints one order ID at a time.",
                    q: "برای افزایش مبلغ همه سفارش‌ها آیا پیمایش تک‌تک لازم است؟",
                    a: "No. A set-based UPDATE is preferable.",
                    priority: false,
                    id: "2-11",
                },
                {
                    title: "Synonyms",
                    fa: "اگر نام کامل یک شیء طولانی است یا می‌خواهی نام مورد استفاده برنامه از محل واقعی داده جدا باشد، یک نام مستعار تعریف کن. تغییر محل شیء می‌تواند با تغییر همین واسطه مدیریت شود.",
                    tech: "A synonym aliases a supported database object, including objects in other databases or servers. It is not a copy or a security bypass.",
                    sql: "CREATE SYNONYM dbo.SalesOrders FOR dbo.Orders;\nSELECT * FROM dbo.SalesOrders;",
                    out: "Reads the base Orders table through an alias.",
                    q: "آیا نام مستعار نسخه جداگانه‌ای از داده می‌سازد؟",
                    a: "No. It resolves to the referenced object.",
                    priority: false,
                    id: "2-12",
                },
            ],
        },
        {
            name: "Performance & Optimization",
            lessons: [
                {
                    title: "Execution Plan",
                    fa: "برای فهمیدن علت کندی، فقط متن پرس‌وجو کافی نیست. نقشه اجرا نشان می‌دهد موتور از کدام مسیر داده را خوانده، چگونه جدول‌ها را وصل کرده و کجا تخمینش اشتباه بوده است.",
                    tech: "Estimated plans do not execute the query; actual plans add runtime metrics. Compare estimated and actual rows, reads, warnings and operator properties.",
                    sql: "SET STATISTICS XML ON;\nSELECT * FROM Orders WHERE CustomerId = 1;\nSET STATISTICS XML OFF;",
                    out: "Inspect the plan in SSMS; actual plan shortcut: Ctrl+M before execution.",
                    q: "آیا درصد هزینه نمایش‌داده‌شده زمان واقعی اجراست؟",
                    a: "No. It is an optimizer cost estimate, even in an actual plan.",
                    priority: true,
                    id: "3-1",
                },
                {
                    title: "Query Optimizer",
                    fa: "یک پرس‌وجو فقط می‌گوید چه داده‌ای لازم است، نه اینکه دقیقاً چطور پیدا شود. موتور با توجه به شاخص‌ها و اطلاعات آماری مسیرهای مختلف را مقایسه می‌کند و یک مسیر کم‌هزینه انتخاب می‌کند.",
                    tech: "Cost-based optimization considers access paths, join order and physical operators such as Nested Loops, Hash Match and Merge Join. It does not exhaustively search every plan.",
                    sql: "SELECT c.Name, o.Amount FROM Customers c\nJOIN Orders o ON o.CustomerId = c.Id\nWHERE o.Amount > 500;",
                    out: "Possible plan: scan Orders, then lookup Customers; larger datasets may favor a hash join.",
                    q: "آیا ترتیب نوشتن جدول‌ها همیشه ترتیب واقعی اتصال را تعیین می‌کند؟",
                    a: "No. The optimizer can reorder eligible joins.",
                    priority: false,
                    id: "3-2",
                },
                {
                    title: "Clustered Index",
                    fa: "مثل کتابی است که خود صفحه‌های اطلاعات در ساختار مرتب‌شده‌ای قرار دارند. هر جدول معمولی فقط یک چنین ساختاری دارد، چون داده اصلی نمی‌تواند هم‌زمان در چند ترتیب فیزیکی مستقل قرار گیرد.",
                    tech: "Rowstore clustered index leaf pages contain data rows, logically ordered by key. Physical disk order and SELECT output order are not guaranteed.",
                    sql: "CREATE TABLE dbo.Events (Id bigint NOT NULL, Payload nvarchar(100));\nCREATE UNIQUE CLUSTERED INDEX CX_Events ON dbo.Events(Id);",
                    out: "The leaf contains Id and Payload. A table without a clustered index is a heap.",
                    q: "آیا وجود این شاخص ترتیب نتیجه را بدون دستور مرتب‌سازی تضمین می‌کند؟",
                    a: "No. Always use ORDER BY when ordering matters.",
                    priority: true,
                    id: "3-3",
                },
                {
                    title: "Non-Clustered Index",
                    fa: "مانند فهرست انتهای کتاب است؛ به جای جست‌وجوی کل کتاب، ابتدا کلید مورد نظر را پیدا می‌کنی و سپس به محل داده اصلی می‌روی. داشتن فهرست‌های زیاد هزینه نوشتن را بالا می‌برد.",
                    tech: "A separate B-tree stores index keys and a row locator (clustered key or heap RID). Included columns can avoid extra lookups.",
                    sql: "CREATE INDEX IX_Orders_CustomerId ON dbo.Orders(CustomerId);\nSELECT * FROM Orders WHERE CustomerId = 1;",
                    out: "The engine may seek the index, then look up remaining columns.",
                    q: "آیا اضافه کردن هر شاخص بدون هزینه است؟",
                    a: "No. It consumes storage and adds write/maintenance overhead.",
                    priority: true,
                    id: "3-4",
                },
                {
                    title: "Covering Index",
                    fa: "اگر تمام اطلاعات مورد نیاز در خود فهرست موجود باشد، دیگر نیازی به مراجعه به داده اصلی نیست. برای یک گزارش پرتکرار می‌توان شاخصی متناسب با همان گزارش ساخت.",
                    tech: "A covering index contains all columns needed by a query via keys, includes and implicit row locators. Coverage is query-specific.",
                    sql: "CREATE INDEX IX_Orders_Customer_Cover\nON dbo.Orders(CustomerId) INCLUDE (Amount, Status);\nSELECT Amount, Status FROM Orders WHERE CustomerId = 1;",
                    out: "The query can be satisfied by the index alone.",
                    q: "چرا ستون مبلغ را به بخش ستون‌های اضافی اضافه کردیم؟",
                    a: "To cover the SELECT without necessarily making Amount part of the search key.",
                    priority: true,
                    id: "3-5",
                },
                {
                    title: "Composite Index",
                    fa: "وقتی جست‌وجو بر اساس چند ستون انجام می‌شود، ترتیب ستون‌ها در شاخص اهمیت دارد. مانند دفترچه‌ای که ابتدا بر اساس نام خانوادگی و سپس نام مرتب شده است.",
                    tech: "A multi-key index is ordered by its key sequence. Leading equality predicates followed by range predicates often enable efficient seeks; later keys alone are less useful for seeking.",
                    sql: "CREATE INDEX IX_Orders_Customer_Date\nON dbo.Orders(CustomerId, CreatedAt);\nSELECT * FROM Orders WHERE CustomerId = 1\nAND CreatedAt >= '20260101';",
                    out: "The engine can seek customer 1 and then a date range.",
                    q: "برای جست‌وجو فقط بر اساس تاریخ، آیا همین ترتیب همیشه مناسب است؟",
                    a: "No. A date-leading index may be more appropriate.",
                    priority: true,
                    id: "3-6",
                },
                {
                    title: "Filtered Index",
                    fa: "اگر فقط بخش کوچکی از داده‌ها مهم و پرتکرارند، لازم نیست برای کل جدول شاخص بسازی. مثلاً سفارش‌های در انتظار پرداخت را جداگانه شاخص‌گذاری کن.",
                    tech: "A nonclustered index with a filter predicate. Queries must imply that predicate; parameterization can affect eligibility.",
                    sql: "CREATE INDEX IX_Orders_Pending ON dbo.Orders(CustomerId)\nINCLUDE (Amount) WHERE Status = 'Pending';\nSELECT Amount FROM Orders WHERE Status = 'Pending' AND CustomerId = 1;",
                    out: "Only pending orders occupy this index.",
                    q: "اگر بیشتر سفارش‌ها پرداخت شده‌اند، مزیت چیست؟",
                    a: "A smaller index and lower maintenance for rows outside the filter.",
                    priority: true,
                    id: "3-7",
                },
                {
                    title: "Columnstore Index",
                    fa: "در گزارش‌های تحلیلی معمولاً فقط چند ستون از میلیون‌ها سطر خوانده می‌شود. نگهداری داده بر اساس ستون به جای سطر می‌تواند فشرده‌سازی و پردازش گروهی را بهتر کند.",
                    tech: "Columnstore organizes compressed column segments in rowgroups; batch mode and segment elimination can speed analytics. Suitability depends on workload.",
                    sql: "CREATE NONCLUSTERED COLUMNSTORE INDEX IX_Orders_Analytics\nON dbo.Orders(CustomerId, Amount, CreatedAt);\nSELECT CustomerId, SUM(Amount) FROM Orders GROUP BY CustomerId;",
                    out: "The aggregate may read compressed Amount and CustomerId segments.",
                    q: "برای واکشی یک سفارش با کلید اصلی معمولاً کدام ساختار مناسب‌تر است؟",
                    a: "A rowstore B-tree, not a columnstore scan.",
                    priority: true,
                    id: "3-8",
                },
                {
                    title: "Index Seek / Scan",
                    fa: "جست‌وجوی هدفمند شبیه رفتن مستقیم به صفحه مورد نیاز است؛ پیمایش یعنی خواندن بخش بزرگی از فهرست یا داده. هیچ‌کدام همیشه بد یا خوب نیستند؛ تعداد سطرهای لازم تعیین‌کننده است.",
                    tech: "Seek navigates to a key or range; scan walks index/table pages. A seek can still read many rows or apply a residual predicate; scans can be cheaper for broad queries.",
                    sql: "SET STATISTICS IO ON;\nSELECT * FROM Orders WHERE Id = 2;\nSELECT * FROM Orders;\nSET STATISTICS IO OFF;",
                    out: "A selective key may seek; reading all rows typically scans. Verify actual plans and logical reads.",
                    q: "آیا هر جست‌وجوی هدفمند حتماً سریع‌تر از پیمایش است؟",
                    a: "No. A broad seek or many lookups can cost more than a scan.",
                    priority: false,
                    id: "3-9",
                },
                {
                    title: "Key Lookup",
                    fa: "شاخص فرعی ممکن است فقط شناسه رکورد را داشته باشد، ولی تو مبلغ یا توضیح آن را هم بخواهی. موتور برای گرفتن ستون‌های باقی‌مانده دوباره به داده اصلی مراجعه می‌کند.",
                    tech: "Key Lookup fetches missing columns from the clustered index; RID Lookup does the analogous operation for heaps. Repeated lookups may become expensive.",
                    sql: "-- Assuming IX_Orders_CustomerId exists\nSELECT CustomerId, Amount, Status FROM Orders WHERE CustomerId = 1;",
                    out: "Possible plan: Index Seek → Nested Loops → Key Lookup.",
                    q: "چطور تعداد مراجعه‌های اضافه را کم می‌کنی؟",
                    a: "Use an appropriate covering index or request fewer columns, after measuring.",
                    priority: false,
                    id: "3-10",
                },
                {
                    title: "SARGability",
                    fa: "شرط را طوری بنویس که موتور بتواند مستقیماً محدوده کلید را پیدا کند. اگر روی هر مقدار تاریخ ابتدا تابع اجرا کنی، ممکن است مجبور شود تعداد زیادی سطر را بخواند.",
                    tech: "Search-argumentable predicates enable useful index access. Prefer range predicates over functions on indexed columns; optimizer exceptions exist.",
                    sql: "-- Less index-friendly\nSELECT * FROM Orders WHERE YEAR(CreatedAt) = 2026;\n-- Range predicate\nSELECT * FROM Orders WHERE CreatedAt >= '20260101'\nAND CreatedAt < '20270101';",
                    out: "Both express the same calendar year for these datetime2 values; the range can seek a date index.",
                    q: "چرا بازه تاریخ بهتر از محاسبه سال روی هر سطر است؟",
                    a: "It exposes the indexed key directly as a search range.",
                    priority: true,
                    id: "3-11",
                },
                {
                    title: "Parameter Sniffing",
                    fa: "موتور هنگام ساخت برنامه اجرا ممکن است از مقدار ورودی همان بار استفاده کند. اگر مشتری اول چند سفارش و مشتری بعدی میلیون‌ها سفارش داشته باشد، برنامه مشترک ممکن است برای یکی نامناسب باشد.",
                    tech: "Parameter sniffing is normal and often useful. Skew can make a reused plan inefficient. SQL Server 2022+ compatibility 160 supports eligible Parameter Sensitive Plan optimization.",
                    sql: "-- Compare cached plan behavior for different values\nEXEC dbo.GetOrders @CustomerId = 1;\nEXEC dbo.GetOrders @CustomerId = 2;\n-- Targeted alternative (inside query): OPTION (RECOMPILE)",
                    out: "A rare customer may favor seeks; a very common customer may favor scans.",
                    q: "آیا غیرفعال کردن سراسری این رفتار اولین راه‌حل است؟",
                    a: "No. Diagnose skew and plans first; consider targeted remedies and compile costs.",
                    priority: true,
                    id: "3-12",
                },
                {
                    title: "Plan Cache",
                    fa: "ساخت نقشه اجرا خودش زمان و منابع می‌برد. موتور می‌تواند آن را نگه دارد تا درخواست‌های بعدی از همان نقشه استفاده کنند، اما ممکن است نقشه به دلایل مختلف حذف یا دوباره ساخته شود.",
                    tech: "Compiled plans are cached in memory and reused when eligible. Cache entries can be evicted, invalidated or recompiled; settings and query text affect reuse.",
                    sql: "SELECT TOP (10) cp.usecounts, cp.size_in_bytes, st.text\nFROM sys.dm_exec_cached_plans cp\nCROSS APPLY sys.dm_exec_sql_text(cp.plan_handle) st\nORDER BY cp.usecounts DESC;",
                    out: "Shows cached plan entries and reuse counts, subject to permissions.",
                    q: "آیا این حافظه تاریخچه دائمی همه اجراهاست؟",
                    a: "No. Query Store is better suited for persistent history.",
                    priority: false,
                    id: "3-13",
                },
                {
                    title: "Query Store",
                    fa: "اگر پرس‌وجویی دیروز سریع و امروز کند بوده، به سابقه نیاز داری. این قابلیت آمار اجرا و نقشه‌های قبلی را نگه می‌دارد تا بتوانی تغییر رفتار را بررسی کنی.",
                    tech: "Persists query texts, plans and aggregated runtime stats; can force a known plan when appropriate. Capture and retention settings matter.",
                    sql: "-- Run in a lab database\nALTER DATABASE SqlLearning SET QUERY_STORE = ON;\nSELECT TOP (10) query_id, plan_id FROM sys.query_store_plan;",
                    out: "Compare plan changes and runtime statistics in the Query Store reports in SSMS.",
                    q: "برای پیدا کردن افت عملکرد هفته گذشته از چه چیزی استفاده می‌کنی؟",
                    a: "Query Store, if enabled and history is retained.",
                    priority: false,
                    id: "3-14",
                },
                {
                    title: "Statistics",
                    fa: "موتور برای انتخاب مسیر اجرا باید بداند داده چگونه توزیع شده است. اطلاعات آماری مانند تعداد تقریبی سفارش‌های هر گروه، پایه تصمیم‌گیری موتور است.",
                    tech: "Statistics contain a histogram on the first key and density information. Auto-update may lag behind changing data; estimates are not exact counts.",
                    sql: "CREATE STATISTICS ST_Orders_Amount ON dbo.Orders(Amount);\nDBCC SHOW_STATISTICS ('dbo.Orders', 'ST_Orders_Amount');",
                    out: "Inspect histogram ranges, density and update time.",
                    q: "آیا ساخت اطلاعات آماری لزوماً ساخت شاخص است؟",
                    a: "No. Statistics describe distribution; indexes provide access paths.",
                    priority: false,
                    id: "3-15",
                },
                {
                    title: "Cardinality Estimation",
                    fa: "موتور قبل از اجرا حدس می‌زند از هر مرحله چند سطر خارج می‌شود. اگر انتظار ده سطر داشته باشد ولی یک میلیون سطر برسد، نوع اتصال و حافظه انتخاب‌شده ممکن است مناسب نباشند.",
                    tech: "Estimated cardinality uses statistics and model assumptions. Compare Actual Number of Rows with Estimated Number of Rows; correlations and skew can cause errors.",
                    sql: "SELECT * FROM Orders WHERE CustomerId = 1 AND Status = 'Paid';",
                    out: "Example: estimated 10 vs actual 10,000 rows can lead to unsuitable join choice or memory grant.",
                    q: "برای تشخیص خطای تخمین در نقشه واقعی چه دو عددی را مقایسه می‌کنی؟",
                    a: "Estimated rows vs actual rows.",
                    priority: true,
                    id: "3-16",
                },
                {
                    title: "Index Fragmentation",
                    fa: "با تغییر و درج داده‌ها، صفحه‌های شاخص ممکن است پراکنده یا کم‌تراکم شوند. این موضوع همیشه علت کندی نیست؛ اندازه شاخص و میزان خواندن صفحه‌ها را هم بررسی کن.",
                    tech: "Logical fragmentation and page density are distinct. Reorganize/rebuild decisions depend on workload, size, density and measured benefit, not a universal threshold.",
                    sql: "SELECT index_id, page_count, avg_fragmentation_in_percent,\n avg_page_space_used_in_percent\nFROM sys.dm_db_index_physical_stats(DB_ID(), OBJECT_ID('dbo.Orders'), NULL, NULL, 'SAMPLED');",
                    out: "Review both fragmentation and density before maintenance.",
                    q: "آیا بازسازی شبانه همه شاخص‌ها همیشه لازم است؟",
                    a: "No. Measure benefit, resource use and log/locking impact.",
                    priority: false,
                    id: "3-17",
                },
                {
                    title: "Query Hints",
                    fa: "گاهی بعد از بررسی دقیق می‌خواهی نحوه تصمیم موتور را محدود کنی. این ابزار می‌تواند یک مشکل مشخص را رفع کند، ولی ممکن است با تغییر حجم داده به مشکل تازه تبدیل شود.",
                    tech: "Hints override or constrain optimizer choices. OPTION (RECOMPILE) trades reuse for fresh optimization; MAXDOP limits per-query parallelism.",
                    sql: "SELECT * FROM Orders WHERE CustomerId = 1\nOPTION (RECOMPILE, MAXDOP 2);",
                    out: "The statement is recompiled; parallelism is capped at two for that query.",
                    q: "آیا باید قبل از دیدن نقشه اجرا و اندازه‌گیری از راهنمای اجباری استفاده کنیم؟",
                    a: "No. Treat hints as targeted, tested interventions.",
                    priority: false,
                    id: "3-18",
                },
                {
                    title: "Wait Statistics",
                    fa: "کندی همیشه به معنی مصرف زیاد پردازنده نیست؛ ممکن است درخواست منتظر دیسک، قفل یا حافظه باشد. نوع انتظار سرنخ مهمی برای تشخیص علت واقعی است.",
                    tech: "Wait stats show accumulated wait time by category; use deltas over a time window and correlate with active requests. Global waits include background tasks.",
                    sql: "SELECT TOP (15) wait_type, waiting_tasks_count, wait_time_ms\nFROM sys.dm_os_wait_stats ORDER BY wait_time_ms DESC;",
                    out: "LCK_M_* suggests lock waits; PAGEIOLATCH_* often indicates page I/O waits.",
                    q: "آیا بیشترین انتظار تجمعی همیشه علت کندی همین لحظه است؟",
                    a: "No. Compare interval deltas and current workload.",
                    priority: false,
                    id: "3-19",
                },
                {
                    title: "Memory Grant",
                    fa: "عملیاتی مثل مرتب‌سازی یا اتصال بر اساس درهم‌سازی قبل از اجرا حافظه درخواست می‌کنند. اگر حافظه کافی نباشد ممکن است بخشی از کار به دیسک موقت منتقل شود و اگر زیاد باشد دیگر درخواست‌ها منتظر بمانند.",
                    tech: "Grants reserve workspace memory for sort/hash operators. Underestimation can cause spills; oversized grants reduce concurrency. Memory grant feedback may help eligible queries.",
                    sql: "SELECT session_id, requested_memory_kb, granted_memory_kb, used_memory_kb\nFROM sys.dm_exec_query_memory_grants;",
                    out: "Inspect active grants; actual plan warnings may show spills to tempdb.",
                    q: "دو اثر متضاد حافظه ناکافی و بیش‌ازحد چیست؟",
                    a: "Spills versus reduced concurrency or RESOURCE_SEMAPHORE waits.",
                    priority: false,
                    id: "3-20",
                },
                {
                    title: "Parallelism",
                    fa: "برای بعضی پرس‌وجوهای سنگین موتور کار را بین چند رشته تقسیم می‌کند. این کار ممکن است زمان را کم کند، ولی هماهنگی رشته‌ها هم هزینه دارد و همیشه برای کار کوچک مفید نیست.",
                    tech: "Parallel plans contain exchange operators. MAXDOP caps degree of parallelism; cost threshold influences eligibility, not elapsed time.",
                    sql: "SELECT CustomerId, SUM(Amount) FROM Orders\nGROUP BY CustomerId OPTION (MAXDOP 1);",
                    out: "This query is limited to serial execution; compare against the default on realistic data.",
                    q: "آیا موازی‌سازی همیشه زمان پاسخ را کاهش می‌دهد؟",
                    a: "No. Coordination and resource overhead may outweigh benefits.",
                    priority: false,
                    id: "3-21",
                },
                {
                    title: "Implicit Conversion",
                    fa: "اگر نوع داده پارامتر با نوع ستون متفاوت باشد، موتور ممکن است خودش تبدیل انجام دهد. اگر این تبدیل روی ستون شاخص‌دار اعمال شود، ممکن است مسیر جست‌وجو از دست برود.",
                    tech: "Type precedence determines conversion direction. CONVERT_IMPLICIT on an indexed column can harm estimates or seekability; not all implicit conversions are harmful.",
                    sql: "-- Status is varchar(12) in the lab\nDECLARE @status nvarchar(12) = N'Paid';\nSELECT * FROM Orders WHERE Status = @status;\n-- Prefer matching the column type\nDECLARE @matched varchar(12) = 'Paid';\nSELECT * FROM Orders WHERE Status = @matched;",
                    out: "Check plan properties for conversion warnings; behavior can depend on collation.",
                    q: "برای پارامترهای برنامه چه نوعی انتخاب می‌کنی؟",
                    a: "Match database column type, size and precision where appropriate.",
                    priority: false,
                    id: "3-22",
                },
            ],
        },
        {
            name: "Transactions & Concurrency",
            lessons: [
                {
                    title: "ACID",
                    fa: "انتقال پول را تصور کن: کم کردن از یک حساب و اضافه کردن به حساب دیگر باید با هم موفق شوند یا هیچ‌کدام انجام نشوند. همچنین قوانین داده حفظ شوند، عملیات هم‌زمان نتیجه را خراب نکند و تغییر تأییدشده پس از خرابی باقی بماند.",
                    tech: "Atomicity = all or nothing; Consistency = preserve invariants; Isolation = manage concurrent effects; Durability = committed changes survive failure under normal durable commit.",
                    sql: "BEGIN TRAN;\nUPDATE Accounts SET Balance = Balance - 100 WHERE Id = 1;\nUPDATE Accounts SET Balance = Balance + 100 WHERE Id = 2;\nCOMMIT;",
                    out: "Initial balances 1000/500 → 900/600. Real transfers must validate rows, funds and handle errors with rollback.",
                    q: "اگر دستور دوم شکست بخورد، چه باید شود؟",
                    a: "Roll back the entire transfer. Use TRY/CATCH and appropriate error handling in real code.",
                    priority: false,
                    id: "4-1",
                },
                {
                    title: "Isolation Levels",
                    fa: "وقتی چند نفر هم‌زمان داده را می‌خوانند و می‌نویسند، باید مشخص کنیم هر نفر چه تغییراتی را می‌بیند. جداسازی بیشتر می‌تواند هزینه انتظار یا نگهداری نسخه‌ها را بالا ببرد.",
                    tech: "READ UNCOMMITTED allows dirty reads; READ COMMITTED prevents them; REPEATABLE READ protects read rows; SERIALIZABLE also protects ranges; SNAPSHOT uses transaction-level versions when enabled.",
                    sql: "SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;\nBEGIN TRAN;\nSELECT * FROM Orders WHERE Amount >= 500;\nCOMMIT;\nSET TRANSACTION ISOLATION LEVEL READ COMMITTED;",
                    out: "Serializable protects the qualifying range from conflicting inserts during the transaction.",
                    q: "کدام سطح قفل‌محور مانع اضافه شدن سطر واجد شرایط به نتیجه در همان تراکنش می‌شود؟",
                    a: "SERIALIZABLE (range protection).",
                    priority: true,
                    id: "4-2",
                },
                {
                    title: "Dirty Read",
                    fa: "فرض کن موجودی هنوز در حال تغییر است و تأیید نشده. اگر آن را بخوانی و بعد تغییر لغو شود، تصمیم تو بر اساس مقداری بوده که هرگز واقعاً ثبت نشده است.",
                    tech: "READ UNCOMMITTED or NOLOCK can read uncommitted changes and may exhibit other anomalies. NOLOCK does not eliminate all locks.",
                    sql: "-- Session A\nBEGIN TRAN; UPDATE Accounts SET Balance = 0 WHERE Id = 1;\n-- Session B (before A rolls back)\nSELECT Balance FROM Accounts WITH (NOLOCK) WHERE Id = 1;\n-- Session A\nROLLBACK;",
                    out: "B may see 0, even though A rolls back to 1000.",
                    q: "آیا خواندن بدون قفل برای محاسبه موجودی حساب مناسب است؟",
                    a: "No. It can expose uncommitted and inconsistent results.",
                    priority: false,
                    id: "4-3",
                },
                {
                    title: "Phantom Read",
                    fa: "فرض کن دو بار فهرست سفارش‌های گران را در یک تراکنش می‌خوانی. بین دو خواندن، شخص دیگری سفارش تازه‌ای ثبت می‌کند و ناگهان یک سطر جدید در نتیجه ظاهر می‌شود.",
                    tech: "A predicate returns a different qualifying row set after another transaction commits inserts, deletes or qualifying updates. REPEATABLE READ can still allow phantoms.",
                    sql: "-- Session A: READ COMMITTED, BEGIN TRAN\nSELECT COUNT(*) FROM Orders WHERE Amount >= 500;\n-- Session B: insert a qualifying order and commit\n-- Session A: repeat the SELECT, then COMMIT",
                    out: "Count may change from 3 to 4 although A did not insert anything.",
                    q: "تفاوت این مشکل با تغییر مقدار یک سطر موجود چیست؟",
                    a: "A phantom changes the qualifying set; a non-repeatable read changes a previously read row.",
                    priority: false,
                    id: "4-4",
                },
                {
                    title: "Non-Repeatable Read",
                    fa: "اگر در یک تراکنش دوبار موجودی همان حساب را بخوانی، ممکن است شخص دیگری بین دو خواندن آن را تغییر داده باشد. در این صورت دو مقدار متفاوت برای یک رکورد دریافت می‌کنی.",
                    tech: "A committed concurrent UPDATE or DELETE changes a row between reads. Locking REPEATABLE READ or transaction-level SNAPSHOT prevents this anomaly.",
                    sql: "-- Session A: READ COMMITTED, BEGIN TRAN\nSELECT Balance FROM Accounts WHERE Id = 1;\n-- Session B: UPDATE Accounts SET Balance = 800 WHERE Id = 1;\n-- Session A: repeat the SELECT, then COMMIT",
                    out: "First read 1000, second read 800, assuming no other changes.",
                    q: "کدام سطح قفل‌محور سطرهای خوانده‌شده را تا پایان محافظت می‌کند؟",
                    a: "REPEATABLE READ.",
                    priority: false,
                    id: "4-5",
                },
                {
                    title: "Deadlock",
                    fa: "دو نفر را تصور کن که هر کدام کلید یک اتاق را دارند و منتظر کلید اتاق دیگری هستند. هیچ‌کس پیش نمی‌رود تا موتور یکی از عملیات‌ها را قربانی کند.",
                    tech: "A cyclic wait graph causes SQL Server to choose a victim (error 1205) and roll back its transaction. Retry the whole unit safely and use consistent resource ordering.",
                    sql: "-- Session A: BEGIN TRAN; update account 1\n-- Session B: BEGIN TRAN; update account 2\n-- Session A: update account 2 (wait)\n-- Session B: update account 1 (deadlock)\n-- Roll back any surviving open transaction.",
                    out: "One transaction is selected as victim; the other can proceed.",
                    q: "برای کاهش احتمال این چرخه چه الگوی ساده‌ای وجود دارد؟",
                    a: "Access shared resources in the same order and keep transactions short.",
                    priority: true,
                    id: "4-6",
                },
                {
                    title: "Blocking",
                    fa: "اگر یک نفر هنوز تغییر حساب را تأیید نکرده، نفر دوم ممکن است برای دسترسی ناسازگار به همان حساب منتظر بماند. این انتظار الزاماً چرخه یا خطا نیست.",
                    tech: "Blocking occurs when a request waits for an incompatible lock; it can be normal. Diagnose the head blocker and transaction duration.",
                    sql: "SELECT session_id, blocking_session_id, wait_type, wait_time\nFROM sys.dm_exec_requests WHERE blocking_session_id > 0;",
                    out: "A holds an exclusive lock; B waits until A commits or rolls back.",
                    q: "آیا هر انتظار ناشی از قفل یک بن‌بست است؟",
                    a: "No. A deadlock requires a cycle; ordinary blocking can resolve naturally.",
                    priority: true,
                    id: "4-7",
                },
                {
                    title: "Lock Escalation",
                    fa: "اگر عملیات بزرگی روی هزاران سطر قفل بگیرد، نگهداری تک‌تک قفل‌ها هزینه دارد. موتور ممکن است قفل درشت‌تری بگیرد که هم‌زمانی دیگر عملیات‌ها را محدود کند.",
                    tech: "SQL Server may escalate many row/page locks to a table or eligible partition-level lock, based on lock counts and memory pressure. Thresholds are not guaranteed.",
                    sql: "SELECT resource_type, request_mode, request_status, COUNT(*) AS N\nFROM sys.dm_tran_locks\nWHERE request_session_id = @@SPID\nGROUP BY resource_type, request_mode, request_status;",
                    out: "Observe locks in a large lab transaction; a small lab may never escalate.",
                    q: "چرا تغییر دسته‌ای کوچک گاهی بهتر از یک تغییر عظیم است؟",
                    a: "Shorter batches may reduce lock footprint and escalation risk; measure tradeoffs.",
                    priority: false,
                    id: "4-8",
                },
                {
                    title: "Optimistic Concurrency",
                    fa: "فرض می‌کنیم بیشتر کاربران هم‌زمان یک رکورد را تغییر نمی‌دهند. هنگام ذخیره بررسی می‌کنیم از زمان خواندن، شخص دیگری آن را تغییر نداده باشد؛ در صورت تعارض باید تصمیم تازه بگیریم.",
                    tech: "Use rowversion or another concurrency token in the UPDATE predicate. Zero affected rows indicates a conflict. EF Core can map a token with IsRowVersion().",
                    sql: "DECLARE @version binary(8);\nSELECT @version = Version FROM Accounts WHERE Id = 1;\nUPDATE Accounts SET Balance = 900 WHERE Id = 1 AND Version = @version;\nSELECT @@ROWCOUNT AS AffectedRows;",
                    out: "If another update changed the token, AffectedRows = 0; EF can throw DbUpdateConcurrencyException.",
                    q: "آیا مقدار نسخه زمان واقعی تغییر رکورد است؟",
                    a: "No. SQL Server rowversion is a binary counter, not a datetime.",
                    priority: false,
                    id: "4-9",
                },
                {
                    title: "Pessimistic Concurrency",
                    fa: "اگر احتمال برخورد زیاد است، می‌توان از ابتدا رکورد مورد نیاز را قفل کرد تا شخص دیگری نتواند هم‌زمان تغییر ناسازگار انجام دهد. در مقابل باید مراقب زمان طولانی تراکنش بود.",
                    tech: "UPDLOCK can reserve an update lock through the transaction; HOLDLOCK applies serializable semantics for that table reference when range protection is required.",
                    sql: "BEGIN TRAN;\nSELECT Balance FROM Accounts WITH (UPDLOCK, HOLDLOCK) WHERE Id = 1;\nUPDATE Accounts SET Balance = Balance - 10 WHERE Id = 1;\nCOMMIT;",
                    out: "A competing writer waits until the lock is released.",
                    q: "این روش چه هزینه‌ای برای کاربران دیگر دارد؟",
                    a: "Blocking and potentially deadlocks or reduced throughput.",
                    priority: false,
                    id: "4-10",
                },
                {
                    title: "Row Versioning",
                    fa: "به جای مجبور کردن خواننده به انتظار برای نویسنده، موتور می‌تواند نسخه قبلی تأییدشده داده را ارائه دهد. نسخه‌ها تا زمانی که لازم باشند نگهداری می‌شوند و هزینه فضا دارند.",
                    tech: "RCSI gives a statement-level snapshot under READ COMMITTED; SNAPSHOT gives a transaction-level snapshot. Version storage depends on configuration (tempdb or persistent version store with ADR).",
                    sql: "-- Lab database; requires suitable admin access and coordination\nALTER DATABASE SqlLearning SET READ_COMMITTED_SNAPSHOT ON;\n-- READ COMMITTED queries now use statement-level versioning.",
                    out: "An uncommitted balance change does not have to block an ordinary versioned reader.",
                    q: "آیا نگهداری نسخه‌ها همان ستون شمارنده نسخه است؟",
                    a: "No. Row versioning stores historical row images; rowversion is a concurrency token.",
                    priority: true,
                    id: "4-11",
                },
                {
                    title: "Snapshot Isolation",
                    fa: "اگر یک گزارش چند پرس‌وجو دارد و لازم است همه آن‌ها یک تصویر سازگار از داده ببینند، می‌توان از نسخه‌های مربوط به آغاز تراکنش استفاده کرد. این روش جلوی همه انواع تعارض نوشتن را نمی‌گیرد.",
                    tech: "Enable ALLOW_SNAPSHOT_ISOLATION, then use SNAPSHOT for transaction-level read consistency. Concurrent updates can cause update conflict error 3960; write skew can still occur.",
                    sql: "ALTER DATABASE SqlLearning SET ALLOW_SNAPSHOT_ISOLATION ON;\nSET TRANSACTION ISOLATION LEVEL SNAPSHOT;\nBEGIN TRAN;\nSELECT Balance FROM Accounts WHERE Id = 1;\nSELECT Balance FROM Accounts WHERE Id = 1;\nCOMMIT;\nSET TRANSACTION ISOLATION LEVEL READ COMMITTED;",
                    out: "Both reads see the same transaction snapshot even after a concurrent committed update.",
                    q: "تفاوت تصویر لحظه‌ای در سطح دستور با سطح تراکنش چیست؟",
                    a: "RCSI refreshes per statement; SNAPSHOT is consistent across the transaction.",
                    priority: false,
                    id: "4-12",
                },
                {
                    title: "Savepoints",
                    fa: "گاهی وسط یک فرایند می‌خواهی یک بخش اختیاری را لغو کنی ولی تغییرات قبلی باقی بمانند. یک نقطه بازگشت تعریف کن و در صورت نیاز فقط تا همان نقطه برگرد.",
                    tech: "SAVE TRANSACTION establishes a partial rollback point. It is not a nested independent commit; an uncommittable transaction requires full rollback.",
                    sql: "BEGIN TRAN;\nUPDATE Accounts SET Balance = Balance + 10 WHERE Id = 1;\nSAVE TRAN OptionalStep;\nUPDATE Accounts SET Balance = Balance + 20 WHERE Id = 2;\nROLLBACK TRAN OptionalStep;\nCOMMIT;",
                    out: "Account 1 gains 10; account 2 is unchanged.",
                    q: "آیا بازگشت به نقطه میانی تراکنش را پایان می‌دهد؟",
                    a: "No. Commit or full rollback is still required.",
                    priority: false,
                    id: "4-13",
                },
                {
                    title: "Transaction Log",
                    fa: "پیش از اینکه تغییر صفحه داده به شکل پایدار نوشته شود، اطلاعات لازم در دفتر ثبت تغییرات ذخیره می‌شود. موتور از آن برای بازیابی پس از خرابی و برگرداندن عملیات استفاده می‌کند.",
                    tech: "Write-ahead logging records changes before dirty data pages are flushed. Log reuse depends on recovery model, backups and active transactions; truncation is not shrinking.",
                    sql: "SELECT name, recovery_model_desc, log_reuse_wait_desc\nFROM sys.databases WHERE database_id = DB_ID();\nSELECT * FROM sys.dm_db_log_space_usage;",
                    out: "ACTIVE_TRANSACTION or LOG_BACKUP may explain why log space cannot be reused.",
                    q: "آیا کوچک کردن فایل ثبت تغییرات مشکل علت رشد را رفع می‌کند؟",
                    a: "No. Diagnose reuse waits, transaction size and backup strategy.",
                    priority: false,
                    id: "4-14",
                },
            ],
        },
        {
            name: "Data Architecture & Management",
            lessons: [
                {
                    title: "Table Partitioning",
                    fa: "وقتی جدول سال‌ها داده دارد، می‌توان سطرها را بر اساس بازه‌هایی مثل تاریخ بخش‌بندی کرد. حذف یا بایگانی یک دوره ساده‌تر می‌شود، اما سریع‌تر شدن هر پرس‌وجو تضمین نشده است.",
                    tech: "A partition function defines boundaries; a partition scheme maps partitions to filegroups. Partition elimination depends on predicates and alignment matters for switching.",
                    sql: "CREATE PARTITION FUNCTION pf_Date(date) AS RANGE RIGHT\nFOR VALUES ('20260101', '20270101');\nCREATE PARTITION SCHEME ps_Date AS PARTITION pf_Date ALL TO ([PRIMARY]);\nCREATE TABLE dbo.Readings (RecordedDate date NOT NULL, Value decimal(10,2))\nON ps_Date(RecordedDate);",
                    out: "Three partitions: before 2026, 2026, and 2027 onward.",
                    q: "آیا بدون شرط روی کلید بخش‌بندی همیشه فقط یک بخش خوانده می‌شود؟",
                    a: "No. Partition elimination requires a useful predicate and plan.",
                    priority: false,
                    id: "5-1",
                },
                {
                    title: "Temporal Tables",
                    fa: "اگر می‌خواهی بدانی وضعیت یک رکورد در هفته گذشته چه بوده، می‌توان تاریخچه نسخه‌های قبلی را به دیتابیس سپرد. این قابلیت برای بررسی تغییرات وضعیت بسیار مفید است.",
                    tech: "System-versioned temporal tables maintain current and history tables with a UTC system-time period. FOR SYSTEM_TIME queries historical row versions; it does not automatically record the actor.",
                    sql: "CREATE TABLE dbo.AssetState (\n Id int PRIMARY KEY, State varchar(20),\n ValidFrom datetime2 GENERATED ALWAYS AS ROW START NOT NULL,\n ValidTo datetime2 GENERATED ALWAYS AS ROW END NOT NULL,\n PERIOD FOR SYSTEM_TIME (ValidFrom, ValidTo)\n) WITH (SYSTEM_VERSIONING = ON (HISTORY_TABLE = dbo.AssetStateHistory));\nSELECT * FROM dbo.AssetState FOR SYSTEM_TIME AS OF '2026-01-01T10:00:00';",
                    out: "Returns rows valid at the given UTC instant, if history exists.",
                    q: "آیا این قابلیت به تنهایی مشخص می‌کند کدام کاربر تغییر داده است؟",
                    a: "No. Store actor information separately if required.",
                    priority: true,
                    id: "5-2",
                },
                {
                    title: "Change Data Capture (CDC)",
                    fa: "برای همگام کردن دیتابیس با سامانه جست‌وجو یا تحلیل، لازم نیست همیشه کل جدول را بخوانی. می‌توان تغییرات ثبت‌شده را به ترتیب دریافت کرد و به مقصد منتقل کرد.",
                    tech: "CDC asynchronously captures committed changes from the log into change tables, with LSN positions and retention. On SQL Server, capture normally relies on SQL Server Agent (or relevant replication setup).",
                    sql: "-- Requires supported edition, permissions and capture configuration\nEXEC sys.sp_cdc_enable_db;\nEXEC sys.sp_cdc_enable_table @source_schema=N'dbo', @source_name=N'Orders',\n @role_name=NULL;\nSELECT sys.fn_cdc_get_min_lsn('dbo_Orders'), sys.fn_cdc_get_max_lsn();",
                    out: "A consumer reads a retained LSN interval with cdc.fn_cdc_get_all_changes_dbo_Orders and checkpoints progress.",
                    q: "آیا مصرف‌کننده می‌تواند بدون محدودیت زمانی بعداً تغییرات را دریافت کند؟",
                    a: "No. Retention can remove old changes; handle gaps and resnapshot when needed.",
                    priority: true,
                    id: "5-3",
                },
                {
                    title: "Change Tracking",
                    fa: "اگر فقط لازم است بدانیم از آخرین همگام‌سازی کدام رکوردها تغییر کرده‌اند، نیازی به ذخیره همه مقادیر قبلی نیست. شناسه‌های تغییرکرده را پیدا می‌کنیم و وضعیت فعلی را می‌خوانیم.",
                    tech: "Change Tracking records changed keys, operation and versions, not full row history. Consumers validate minimum valid version and use a consistent sync boundary.",
                    sql: "ALTER DATABASE SqlLearning SET CHANGE_TRACKING = ON\n(CHANGE_RETENTION = 2 DAYS, AUTO_CLEANUP = ON);\nALTER TABLE dbo.Orders ENABLE CHANGE_TRACKING;\nSELECT CHANGE_TRACKING_CURRENT_VERSION() AS SyncVersion;\n-- After a valid initial sync, query CHANGETABLE(CHANGES dbo.Orders, @lastVersion).",
                    out: "A sync process fetches keys and joins current rows; deletes need special handling.",
                    q: "برای دریافت مقدار قبلی تمام تغییرات این روش کافی است؟",
                    a: "No. CDC or temporal history may be more appropriate.",
                    priority: false,
                    id: "5-4",
                },
                {
                    title: "In-Memory OLTP",
                    fa: "برای بعضی بارهای تراکنشی بسیار پرتکرار می‌توان جدول‌هایی طراحی کرد که ساختار اصلی آن‌ها در حافظه باشد. این کار نیازمند طراحی و ظرفیت مناسب است و جایگزین خودکار تمام جدول‌ها نیست.",
                    tech: "Memory-optimized tables use specialized indexes and optimistic multi-version concurrency. Durable tables persist changes; SCHEMA_ONLY data is lost on restart. Requires database configuration.",
                    sql: "-- Requires a MEMORY_OPTIMIZED_DATA filegroup and sufficient memory\nCREATE TABLE dbo.FastCounters (\n Id int NOT NULL PRIMARY KEY NONCLUSTERED, Value bigint NOT NULL\n) WITH (MEMORY_OPTIMIZED = ON, DURABILITY = SCHEMA_AND_DATA);",
                    out: "A durable memory-optimized counter table; benchmark under realistic contention.",
                    q: "آیا جدول حافظه‌محور همیشه پس از راه‌اندازی دوباره خالی است؟",
                    a: "No. SCHEMA_AND_DATA is durable; SCHEMA_ONLY is not.",
                    priority: false,
                    id: "5-5",
                },
                {
                    title: "Full-Text Search",
                    fa: "برای جست‌وجوی متن طولانی، تطبیق ساده زیررشته همیشه مناسب نیست. موتور جست‌وجوی متنی می‌تواند واژه‌ها و شکل‌های زبانی را شاخص‌گذاری کند.",
                    tech: "Full-text indexes tokenize text using language-specific word breakers. CONTAINS supports terms and expressions; FREETEXT matches meaning-related linguistic forms, not vector semantics.",
                    sql: "-- Requires installed Full-Text Search feature\nCREATE FULLTEXT CATALOG SearchCatalog;\nCREATE FULLTEXT INDEX ON dbo.Customers(Name LANGUAGE 1033)\nKEY INDEX PK_Customers ON SearchCatalog;\nSELECT * FROM Customers WHERE CONTAINS(Name, '\"Ali\"');",
                    out: "Returns customers whose indexed Name contains the token Ali after population.",
                    q: "آیا جست‌وجوی تمام‌متن همان جست‌وجوی زیررشته دلخواه است؟",
                    a: "No. It is token-based and language-aware.",
                    priority: false,
                    id: "5-6",
                },
                {
                    title: "Data Compression",
                    fa: "اگر صفحه‌های داده الگوهای تکراری دارند، موتور می‌تواند آن‌ها را با فضای کمتری نگه دارد. خواندن صفحه‌های کمتر ممکن است مفید باشد ولی فشرده‌سازی هزینه پردازنده هم دارد.",
                    tech: "ROW compression changes storage of supported values; PAGE adds prefix and dictionary compression. Estimate savings and benchmark CPU, I/O and write overhead.",
                    sql: "EXEC sp_estimate_data_compression_savings 'dbo', 'Orders', NULL, NULL, 'PAGE';\n-- Lab only\nALTER TABLE dbo.Orders REBUILD WITH (DATA_COMPRESSION = PAGE);",
                    out: "Compare estimated size and actual workload after compression.",
                    q: "آیا همیشه فشرده‌سازی باعث افزایش سرعت می‌شود؟",
                    a: "No. It trades storage/I/O savings against CPU and maintenance cost.",
                    priority: false,
                    id: "5-7",
                },
                {
                    title: "Replication",
                    fa: "اگر چند سامانه به نسخه‌ای از داده نیاز دارند، می‌توان داده‌های انتخاب‌شده را از منبع به مقصد منتقل کرد. نوع انتقال باید متناسب با میزان تأخیر و جهت تغییرات انتخاب شود.",
                    tech: "Snapshot, transactional and merge replication serve different needs. Publisher, distributor and subscriber roles must be configured; replication is not a backup or universal HA replacement.",
                    sql: "-- Run on a configured publisher to inspect publications\nEXEC sp_helppublication;",
                    out: "Example topology: Publisher → Distributor → Reporting Subscriber.",
                    q: "آیا نسخه گزارش‌گیری همیشه دقیقاً هم‌زمان با منبع است؟",
                    a: "No. Replication latency and agent health matter.",
                    priority: false,
                    id: "5-8",
                },
                {
                    title: "Always On Availability Groups",
                    fa: "برای کاهش توقف سرویس هنگام خرابی سرور، چند نمونه دیتابیس را در یک گروه دسترس‌پذیری قرار می‌دهیم. در شرایط مناسب سرویس می‌تواند به نمونه سالم منتقل شود.",
                    tech: "Availability groups replicate transaction log records to secondary replicas. Synchronous commit and automatic failover require configuration and quorum conditions; asynchronous commit risks data loss on failover.",
                    sql: "SELECT database_id, is_local, synchronization_state_desc,\n synchronization_health_desc, log_send_queue_size, redo_queue_size\nFROM sys.dm_hadr_database_replica_states;",
                    out: "On an AG member, inspect replica health and lag; setup requires suitable infrastructure.",
                    q: "آیا گروه دسترس‌پذیری جایگزین نسخه پشتیبان است؟",
                    a: "No. Logical corruption/deletions can propagate; retain independent backups.",
                    priority: false,
                    id: "5-9",
                },
                {
                    title: "Service Broker",
                    fa: "گاهی می‌خواهی پس از ثبت یک عملیات، کار دیگری بدون انتظار کاربر انجام شود. صف داخلی دیتابیس امکان ارسال پیام تراکنشی و دریافت بعدی آن را فراهم می‌کند.",
                    tech: "Service Broker provides transactional queues, services and ordered conversation delivery. SEND/RECEIVE run in transactions; setup, activation and poison-message handling matter.",
                    sql: "-- Lab queue; messaging also requires services, contracts and dialogs\nCREATE QUEUE dbo.WorkQueue;\nSELECT name, is_receive_enabled FROM sys.service_queues;",
                    out: "Conceptual flow: transaction sends message → queue → worker receives and processes.",
                    q: "آیا ساخت صف به تنهایی سامانه ارسال و مصرف کامل می‌سازد؟",
                    a: "No. Configure services, dialogs, consumers and operational monitoring.",
                    priority: false,
                    id: "5-10",
                },
                {
                    title: "Row-Level Security",
                    fa: "در سامانه چندمستاجری، هر کاربر باید فقط رکوردهای مجاز خودش را ببیند. می‌توان این محدودیت را در سطح دیتابیس تعریف کرد تا حتی اگر یک پرس‌وجو فیلتر را فراموش کرد، سیاست اعمال شود.",
                    tech: "RLS uses security policies and inline TVF predicates. Filter predicates hide rows; block predicates restrict writes. Session identity/context must be set securely by a trusted application.",
                    sql: "CREATE FUNCTION dbo.CustomerFilter(@id int)\nRETURNS TABLE WITH SCHEMABINDING AS RETURN\nSELECT 1 AS Allowed WHERE @id = TRY_CONVERT(int, SESSION_CONTEXT(N'CustomerId'));\nGO\nCREATE SECURITY POLICY dbo.OrderPolicy ADD FILTER PREDICATE\n dbo.CustomerFilter(CustomerId) ON dbo.Orders WITH (STATE = ON);\nGO\nEXEC sys.sp_set_session_context @key=N'CustomerId', @value=1;\nSELECT * FROM Orders;",
                    out: "With trusted context 1, SELECT exposes customer 1 rows. This example does not protect inserts; add block predicates as needed.",
                    q: "آیا اگر کاربر بتواند هویت نشست خود را آزادانه جعل کند، سیاست کافی است؟",
                    a: "No. Establish identity securely and enforce write restrictions too.",
                    priority: false,
                    id: "5-11",
                },
                {
                    title: "JSON Functions",
                    fa: "گاهی بخشی از داده ساختار ثابت ندارد؛ مثلاً مشخصات متنوع حسگرها. می‌توان سند متنی ساختاریافته را ذخیره کرد و بخش مورد نیاز آن را استخراج کرد.",
                    tech: "JSON_VALUE extracts scalar values; JSON_QUERY extracts objects/arrays; OPENJSON expands rows (compatibility 130+); ISJSON validates input. Native JSON availability depends on version.",
                    sql: "DECLARE @doc nvarchar(max) = N'{\"device\":\"A1\",\"readings\":[12,15]}';\nSELECT JSON_VALUE(@doc, '$.device') AS Device;\nSELECT value FROM OPENJSON(@doc, '$.readings');",
                    out: "Device = A1; readings = 12 and 15.",
                    q: "برای تبدیل آرایه به چند سطر از کدام تابع استفاده می‌کنی؟",
                    a: "OPENJSON.",
                    priority: false,
                    id: "5-12",
                },
                {
                    title: "HierarchyId",
                    fa: "برای درخت‌هایی مانند پوشه‌ها یا تجهیزات، می‌توان مسیر هر گره را با نوع داده ویژه نگه داشت. این کار جست‌وجوی فرزندان را ساده می‌کند، اما صحت ساختار هنوز باید کنترل شود.",
                    tech: "hierarchyid represents a position in a tree. GetAncestor, GetDescendant and IsDescendantOf support navigation. It does not enforce uniqueness or parent existence automatically.",
                    sql: "DECLARE @root hierarchyid = hierarchyid::Parse('/1/');\nDECLARE @child hierarchyid = hierarchyid::Parse('/1/2/');\nSELECT @child.IsDescendantOf(@root) AS IsChild, @child.GetLevel() AS Depth;",
                    out: "IsChild = 1, Depth = 2.",
                    q: "آیا نوع مسیر خودش وجود والد را تضمین می‌کند؟",
                    a: "No. Enforce tree invariants separately.",
                    priority: false,
                    id: "5-13",
                },
                {
                    title: "Graph Tables",
                    fa: "اگر داده بیشتر شبیه شبکه‌ای از ارتباطات است تا یک درخت، می‌توان موجودیت‌ها را به صورت گره و ارتباط‌ها را به صورت یال تعریف کرد. مثلاً حسگرها به چند دستگاه یا محل متصل باشند.",
                    tech: "SQL Graph node and edge tables represent relationships with internal graph identifiers. MATCH expresses graph patterns; ordinary relational designs may also be suitable.",
                    sql: "CREATE TABLE dbo.Person (Name nvarchar(50)) AS NODE;\nCREATE TABLE dbo.Knows AS EDGE;\nINSERT dbo.Person VALUES (N'Ali'), (N'Sara');\nINSERT dbo.Knows ($from_id, $to_id)\nSELECT a.$node_id, b.$node_id FROM dbo.Person a, dbo.Person b\nWHERE a.Name=N'Ali' AND b.Name=N'Sara';\nSELECT a.Name, b.Name FROM dbo.Person a, dbo.Knows k, dbo.Person b\nWHERE MATCH(a-(k)->b);",
                    out: "Ali → Sara appears as a directed relationship.",
                    q: "برای داده‌ای که چند مسیر ارتباطی دارد آیا ساختار درختی همیشه مناسب است؟",
                    a: "No. A graph may better represent arbitrary relationships.",
                    priority: false,
                    id: "5-14",
                },
            ],
        },
    ],
    quizzes = [
        [
            [
                "Which construct retains each original order while calculating a running total?",
                ["GROUP BY", "Window Functions", "PIVOT"],
                1,
                "A window aggregate adds a value to each row without collapsing it.",
            ],
            [
                "Which APPLY keeps a customer with no orders?",
                ["CROSS APPLY", "INNER JOIN", "OUTER APPLY"],
                2,
                "OUTER APPLY preserves the left row and fills missing right columns with NULL.",
            ],
            [
                "What ends a recursive CTE normally?",
                ["An iteration returns no rows", "The first JOIN", "The first duplicate"],
                0,
                "The recursive member stops when the previous iteration yields no further rows.",
            ],
        ],
        [
            [
                "Which is most composable in a SELECT?",
                ["Stored procedure", "Inline TVF", "Cursor"],
                1,
                "An inline TVF behaves like a parameterized table expression.",
            ],
            [
                "What does a TVP accept?",
                ["A list of strongly typed rows", "Only an integer", "An executable SQL string"],
                0,
                "A table-valued parameter is a READONLY table type.",
            ],
            [
                "How often does an UPDATE trigger fire?",
                ["Once per row", "Once per statement", "Only at COMMIT"],
                1,
                "inserted and deleted may hold multiple rows.",
            ],
        ],
        [
            [
                "Which predicate is more index-friendly?",
                [
                    "YEAR(CreatedAt) = 2026",
                    "CAST(CreatedAt AS varchar) = ...",
                    "CreatedAt >= start AND CreatedAt < end",
                ],
                2,
                "A direct range exposes the search key.",
            ],
            [
                "Where can you inspect historical plan regressions?",
                ["Query Store", "Transaction Log", "Sequence"],
                0,
                "Query Store persists plans and runtime summaries.",
            ],
            [
                "What can cause a sort spill?",
                ["An undersized memory grant", "An alias", "A primary key by itself"],
                0,
                "Insufficient workspace memory can spill work to tempdb.",
            ],
        ],
        [
            [
                "Which anomaly exposes uncommitted changes?",
                ["Phantom read", "Dirty read", "Key lookup"],
                1,
                "A dirty read observes changes that may roll back.",
            ],
            [
                "Which isolation gives a transaction-wide versioned snapshot?",
                ["RCSI", "READ UNCOMMITTED", "SNAPSHOT"],
                2,
                "RCSI gives a statement-level snapshot instead.",
            ],
            [
                "What distinguishes a deadlock?",
                ["A cyclic wait graph", "Any slow query", "A table scan"],
                0,
                "A cycle prevents progress until a victim is rolled back.",
            ],
        ],
        [
            [
                "Which captures change values for downstream synchronization?",
                ["CDC", "Synonym", "Sequence"],
                0,
                "CDC exposes retained change rows and LSN positions.",
            ],
            [
                "Which retrieves historical row state at a UTC instant?",
                ["Filtered index", "Temporal table", "Full-text search"],
                1,
                "FOR SYSTEM_TIME AS OF queries temporal history.",
            ],
            [
                "Which type represents a tree position?",
                ["JSON_VALUE", "rowversion", "hierarchyid"],
                2,
                "hierarchyid supports tree path navigation.",
            ],
        ],
    ];
const all = chapters.flatMap(c=>c.lessons);
const practice = {
    "1-1": [
        "مشتری‌ای می‌خواهیم که دست‌کم دو سفارش ۵۰۰ واحدی یا بیشتر داشته باشد. شرط دوم را کجا می‌گذاری؟",
        "درون CTE سه سفارش ۲، ۴ و ۵ می‌ماند. بعد از GROUP BY بنویس HAVING COUNT(*) >= 2. فقط سارا با دو سفارش باقی می‌ماند. اگر شرط مبلغ را روی SUM بگذاری، چند خرید کوچک هم می‌توانند مشتری را وارد گزارش کنند.",
    ],
    "1-2": [
        "ریشه را از ۱ به ۲ تغییر بده. عمق حسگر چند می‌شود؟",
        "خط A ریشهٔ جدید با عمق صفر است. پمپ و موتور عمق یک دارند و حسگر از مسیر پمپ به عمق دو می‌رسد. برای نمایش سطح‌به‌سطح، پیش از OPTION بنویس ORDER BY Depth, Id.",
    ],
    "1-3": [
        "چرا سفارش دوم علی هم رتبهٔ یک دارد و هم جمع تجمعی ۷۲۰؟",
        "رتبه با مبلغ نزولی محاسبه می‌شود، اما پنجرهٔ جمع با شناسه جلو می‌رود. اگر ترتیب پنجرهٔ جمع را به Amount DESC, Id تغییر دهی اولین جمع ۶۰۰ خواهد بود. ترتیب نمایش را جداگانه تعیین کن.",
    ],
    "1-4": [
        "دو سفارش آخر هر مشتری را لازم داریم. با تغییر TOP به ۲ چند ردیف می‌بینی؟",
        "از علی سفارش‌های ۳ و ۲، از سارا ۵ و ۴ و از رضا ۶ را می‌گیری. مینا سفارشی ندارد. نتیجه پنج ردیف است. شناسه در مرتب‌سازی تکلیف تاریخ‌های برابر را روشن می‌کند.",
    ],
    "1-5": [
        "آخرین سفارش پرداخت‌شده را طوری پیدا کن که مینا در گزارش بماند.",
        "شرط AND Status = 'Paid' را داخل APPLY کنار شرط مشتری بنویس. سفارش‌های ۲، ۴ و ۶ برمی‌گردند و برای مینا شناسه تهی است. فیلتر بیرونی روی وضعیت، ردیف تهی را حذف می‌کند.",
    ],
    "1-6": [
        "خانهٔ Pending برای رضا چه مقداری دارد؟ اگر گزارش صفر بخواهد چه می‌کنی؟",
        "هیچ ردیفی برای این ترکیب وجود ندارد. SUM مقدار NULL می‌دهد. در SELECT بیرونی از COALESCE([Pending],0) استفاده کن. با UNPIVOT دیگر نمی‌توان سفارش‌های ادغام‌شده را جدا کرد.",
    ],
    "1-7": [
        "بدون اجرای کد بگو کدام شناسه‌ها بالاتر از میانگین مشتری خود هستند.",
        "میانگین علی حدود ۲۶۶٫۶۷ و سارا ۷۰۰ است. سفارش‌های ۲ و ۴ عبور می‌کنند. تنها سفارش رضا با میانگین خودش برابر است و از شرط بزرگ‌تر عبور نمی‌کند.",
    ],
    "1-8": [
        "برای گزارش مشتری دوم کدام قسمت متن SQL باید تغییر کند؟",
        "فقط مقدار آرگومان پایانی را به ۲ تغییر بده. متن دستور ثابت می‌ماند و ردیف‌های ۴ و ۵ برمی‌گردند. نام ستون مرتب‌سازی را از فهرست مجاز انتخاب کن، چون پارامتر مقدار جای نام ستون را نمی‌گیرد.",
    ],
    "1-9": [
        "چطور بفهمی اجرای دوم دقیقاً چه عملی انجام داده؟",
        "پیش از نقطه‌ویرگول انتهایی OUTPUT $action, inserted.Id را اضافه کن. بار اول INSERT و بار دوم UPDATE می‌بینی، حتی اگر نام عوض نشده باشد. برای حذف به‌روزرسانی اضافی، شرط تفاوت نام را به WHEN MATCHED اضافه کن.",
    ],
    "1-10": [
        "جمع کل را با جمع سطرهای گزارش مقایسه کن. چرا برابر نیستند؟",
        "هر سفارش در سه سطح شرکت می‌کند. جمع واقعی ۲۴۰۰ است و جمع همهٔ ردیف‌های خروجی ۷۲۰۰ می‌شود. برای جدا کردن کل از GROUPING_ID(CustomerId,Status) = 3 در HAVING استفاده کن.",
    ],
    "1-11": [
        "CUBE چند ردیف بیشتر از ROLLUP می‌سازد؟",
        "پنج ترکیب واقعی، سه جمع مشتری و یک کل داریم. CUBE دو جمع مستقل وضعیت را هم اضافه می‌کند و تعداد از ۹ به ۱۱ می‌رسد.",
    ],
    "2-1": [
        "کدام تابع برای محاسبهٔ جمع سفارش‌های علی در یک SELECT مناسب است؟",
        "از SELECT SUM(Amount) FROM dbo.CustomerOrders(1) استفاده کن. خروجی ۸۰۰ است. تابع اسکالر فقط یک مقدار می‌دهد و تابع LargeOrders اصلاً شناسهٔ مشتری را در خروجی ندارد.",
    ],
    "2-2": [
        "قرارداد خروجی را طوری تغییر بده که افزودن ستون مالیات، پاسخ سرویس را عوض نکند.",
        "در رویه به جای ستاره، Id, Amount, Status را برگردان. خروجی را برای مشتری ۱ با سه ردیف و مشتری ۴ با صفر ردیف آزمایش کن. هر دو باید دقیقاً همان سه ستون را داشته باشند.",
    ],
    "2-3": [
        "چرا سفارش ۵ با تغییر شرط بیرونی به بزرگ‌تر یا مساوی ۵۰۰ باز هم دیده نمی‌شود؟",
        "وضعیت آن Pending است. شرط Paid در تعریف نما همچنان برقرار است. سفارش‌های ۲ و ۴ تنها ردیف‌های واجد شرایط هستند.",
    ],
    "2-4": [
        "یک سفارش ۱۲۰ واحدی علی را به ۱۳۰ تغییر بده. کدام مقادیر نما عوض می‌شوند؟",
        "در تراکنش آزمایشی، مبلغ ردیف ۱ را تغییر بده و نما را بخوان. تعداد ۳ می‌ماند و جمع از ۸۰۰ به ۸۱۰ می‌رسد. با ROLLBACK هر دو تغییر جدول و نما برمی‌گردند.",
    ],
    "2-5": [
        "اگر مبلغ سفارش‌های ۱ و ۲ با یک دستور زیاد شود، چند رکورد حسابرسی انتظار داری؟",
        "تریگر یک بار اجرا می‌شود و اتصال inserted به deleted دو جفت ردیف می‌سازد. در همان تراکنش تغییرات را در OrderAudit بخوان و سپس ROLLBACK کن. رکوردهای حسابرسی هم برمی‌گردند.",
    ],
    "2-6": [
        "برای سفارش سوم مبلغ مالیات‌دار را پیش‌بینی کن. چرا ذخیره کردن آن هزینه دارد؟",
        "۸۰ ضرب‌در ۱٫۰۹ برابر ۸۷٫۲۰ است. با PERSISTED مقدار در ردیف ذخیره می‌شود و تغییر Amount مستلزم محاسبه و نگهداری مجدد است.",
    ],
    "2-7": [
        "چرا جدول موقت فقط دو ردیف دارد؟",
        "شرط سخت‌گیرانهٔ بزرگ‌تر از ۵۰۰ سفارش ۵ را حذف کرده است. قبل از DROP هر دو سفارش ۲ و ۴ را بخوان. با تغییر شرط به >= ردیف سوم هم وارد می‌شود.",
    ],
    "2-8": [
        "اگر شناسهٔ ۱ را دوبار وارد متغیر جدولی کنی چه اتفاقی می‌افتد؟",
        "کلید اصلی مقدار تکراری را رد می‌کند. اگر همهٔ مقادیر در یک INSERT باشند همان دستور به‌طور کامل شکست می‌خورد. بدون یکتایی، اتصال می‌تواند سفارش ۱ را دوبار نشان دهد.",
    ],
    "2-9": [
        "فهرست ۱، ۳ و ۹۹ را به رویه بده. چگونه شناسهٔ گمشده را پیدا می‌کنی؟",
        "اتصال داخلی فقط ۱ و ۳ را می‌دهد. از سمت پارامتر جدولی LEFT JOIN بزن و با WHERE o.Id IS NULL شناسهٔ ۹۹ را پیدا کن.",
    ],
    "2-10": [
        "بعد از دریافت یک شماره، تراکنش را برگردان و دوباره شماره بگیر. چه می‌بینی؟",
        "در آزمایش تک‌نشستی اولین درخواست ۱۰۰۰ و بعدی ۱۰۰۱ است. تخصیص شماره با برگشت تراکنش لغو نمی‌شود. فاصله در شماره‌ها به تنهایی نشانهٔ حذف رکورد نیست.",
    ],
    "2-11": [
        "اگر تنها هدف نمایش شناسه‌ها به ترتیب باشد، حلقه را چطور حذف می‌کنی؟",
        "با SELECT Id FROM dbo.Orders ORDER BY Id یک مجموعهٔ مرتب تحویل بگیر. نسخهٔ PRINT پیام‌های مجزا می‌فرستد و بدون ORDER BY ترتیب آن هم تضمین ندارد.",
    ],
    "2-12": [
        "بعد از ساخت نام مستعار، یک سفارش تازه اضافه کن. لازم است نام مستعار را به‌روز کنی؟",
        "خیر. نام مستعار به شیء اصلی اشاره می‌کند و کپی داده ندارد. تغییر نام شیء اصلی می‌تواند ارجاع را هنگام اجرا خراب کند.",
    ],
    "3-1": [
        "در پلان واقعی کدام عدد را با تخمین مقایسه می‌کنی؟",
        "برای عملگر دسترسی به Orders، تعداد ردیف‌های خروجی واقعی را کنار تخمین همان عملگر و تعداد اجراها بخوان. در دادهٔ پایه سه ردیف منطبق است. تعداد خوانده‌شده می‌تواند بیشتر باشد.",
    ],
    "3-2": [
        "اگر شرط مبلغ را به ۹۰۰ یا بیشتر تغییر دهی چه چیزی حتماً تغییر می‌کند؟",
        "خروجی از دو سفارش به یک سفارش سارا می‌رسد. تغییر نوع JOIN قطعی نیست. روی شش ردیف ممکن است خواندن کل جدول همچنان ارزان باشد.",
    ],
    "3-3": [
        "آیا وجود ایندکس خوشه‌ای یکتا، خروجی را همیشه به ترتیب شناسه تحویل می‌دهد؟",
        "دو شناسهٔ ۲ و ۱ درج کن و برای ترتیب قطعی ORDER BY Id بنویس. مسیر دسترسی و موازی‌سازی می‌توانند ترتیب مشاهده‌شده را تغییر دهند.",
    ],
    "3-4": [
        "چرا گرفتن Id می‌تواند ارزان‌تر از گرفتن همهٔ ستون‌ها باشد؟",
        "در این جدول Id کلید خوشه‌ای و مکان‌یاب ردیف در ایندکس ثانویه است. برای دسترسی به Amount ممکن است مراجعه به جدول لازم شود. هر دو فهرست ستون را در پلان مقایسه کن.",
    ],
    "3-5": [
        "با افزودن CreatedAt به خروجی چه مزیتی ممکن است از بین برود؟",
        "این ستون در ایندکس نمونه موجود نیست. برای پوشش دوباره باید کلید یا ستون ضمیمه باشد. هزینهٔ نگهداری را با تعداد مراجعه‌های حذف‌شده مقایسه کن.",
    ],
    "3-6": [
        "اگر فقط روی تاریخ فیلتر کنی، ترتیب کلیدها چه اثری دارد؟",
        "تاریخ‌ها درون هر مشتری مرتب‌اند. بازهٔ یک تاریخ در کل ایندکس پیوسته نیست. برای گزارشی که همیشه با تاریخ شروع می‌شود ترتیب معکوس کلیدها را هم اندازه بگیر.",
    ],
    "3-7": [
        "کدام سفارش‌ها در ایندکس فیلترشده هستند و کدام‌یک در پاسخ نهایی؟",
        "سفارش‌های ۳ و ۵ در ایندکس‌اند. شرط مشتری فقط ردیف ۳ با مبلغ ۸۰ را نگه می‌دارد. تغییر وضعیت آن به Paid ورودی مربوط را از ایندکس خارج می‌کند.",
    ],
    "3-8": [
        "برای ارزیابی گزارش فروش چه دو آزمونی را کنار هم اجرا می‌کنی؟",
        "روی حجم نماینده، زمان CPU و خواندن‌های گزارش تجمیعی و سپس هزینهٔ درج یک دسته سفارش را بسنج. جمع‌های ۸۰۰، ۱۴۰۰ و ۲۰۰ معیار کنترل صحت روی نمونه‌اند.",
    ],
    "3-9": [
        "آیا دیدن Seek یعنی پرس‌وجو حتماً ارزان است؟",
        "در Messages مقدار logical reads و در پلان تعداد ردیف‌های خوانده‌شده را ببین. Seek روی بازه‌ای بزرگ یا در حلقه‌ای پرتکرار می‌تواند صفحات زیادی بخواند.",
    ],
    "3-10": [
        "چرا حتی پس از ساخت ایندکس ساده ممکن است Key Lookup نبینی؟",
        "جدول کوچک است و اسکن می‌تواند ارزان‌تر باشد. اگر ایندکس پوششی درس قبل هم وجود داشته باشد موتور می‌تواند تمام ستون‌ها را از همان بگیرد. فهرست خروجی عملگر را بخوان.",
    ],
    "3-11": [
        "برای گزارش ژانویه بازه‌ای بنویس که نیمه‌شب اول فوریه را حساب نکند.",
        "CreatedAt >= '20260101' AND CreatedAt < '20260201' همهٔ دقت‌های زمانی روز آخر را پوشش می‌دهد. برای مقایسهٔ پلان، ایندکسی با کلید اول CreatedAt لازم است تا امکان جست‌وجوی مستقیم روی تاریخ را بسنجی.",
    ],
    "3-12": [
        "آیا مشتری اول و دوم برای بازتولید مشکل کافی‌اند؟",
        "سه سفارش در برابر دو سفارش اختلاف ناچیزی است. ابتدا رویهٔ درس ۲٫۲ را بساز. روی نسخهٔ آزمایشی با توزیع نامتوازن، تخمین و مقدار واقعی هر اجرا را کنار مقدار زمان کامپایل بررسی کن.",
    ],
    "3-13": [
        "چرا از usecounts نمی‌توان تعداد دقیق فراخوانی یک دستور را نتیجه گرفت؟",
        "این عدد به استفاده از شیء کش مربوط است. برای آمار دستور execution_count را در sys.dm_exec_query_stats همراه با زمان ایجاد پلان ببین. حذف پلان سابقهٔ آن را از این نما پاک می‌کند.",
    ],
    "3-14": [
        "دو پلان برای یک query_id دیده‌ای. چطور تشخیص می‌دهی کدام کندتر است؟",
        "آمار اجرا را با plan_id به sys.query_store_runtime_stats وصل کن. در بازه‌های مشابه میانگین زمان را با وزن count_executions بسنج. وجود دو پلان به تنهایی افت کارایی را ثابت نمی‌کند.",
    ],
    "3-15": [
        "در هیستوگرام مبلغ، برای مرز ۵۰۰ کدام عدد را بخوانی؟",
        "اگر ۵۰۰ یک RANGE_HI_KEY باشد، EQ_ROWS شمار مقادیر برابر همان مرز است. در نمونه دقیقاً یک سفارش ۵۰۰ واحدی داریم. RANGE_ROWS مربوط به فاصلهٔ باز میان مرزهاست.",
    ],
    "3-16": [
        "چند ردیف واقعاً هر دو شرط را دارند؟",
        "از سه سفارش علی دو مورد Paid هستند. عدد ۲ را با تخمین مقایسه کن. برای بررسی وابستگی، سهم Paid را برای هر مشتری جداگانه حساب کن.",
    ],
    "3-17": [
        "اگر یک ایندکس چند صفحه بیشتر ندارد، درصد پراکندگی بالا چه تصمیمی را توجیه می‌کند؟",
        "به تنهایی هیچ عملیات نگهداری را توجیه نمی‌کند. تعداد صفحات، تراکم و خواندن‌های واقعی گزارش را ثبت کن. اثر یک صفحه روی درصد ایندکس کوچک بسیار زیاد است.",
    ],
    "3-18": [
        "برای سنجش اثر دو راهنمای مثال چه ایرادی در آزمایش وجود دارد؟",
        "دو متغیر هم‌زمان عوض شده‌اند. ابتدا اجرای پایه، سپس فقط RECOMPILE و بعد فقط MAXDOP را با ورودی یکسان مقایسه کن. هزینهٔ کامپایل را هم ثبت کن.",
    ],
    "3-19": [
        "چرا رتبهٔ اول گزارش انتظارها لزوماً علت کندی این دقیقه نیست؟",
        "شمارنده‌ها انباشته‌اند. قبل و بعد از اجرای سناریو دو نمونه بگیر و اختلاف wait_time_ms را برای هر نوع انتظار بسنج. انتظارهای پس‌زمینه را از کار نشست هدف جدا کن.",
    ],
    "3-20": [
        "اگر نتیجه خالی بود، می‌توانی کمبود حافظه را رد کنی؟",
        "این نما درخواست‌های جاری را نشان می‌دهد. هنگام اجرای مرتب‌سازی بزرگ از نشست دیگری نمونه بگیر و اخطار Spill در پلان واقعی همان اجرا را هم بررسی کن.",
    ],
    "3-21": [
        "MAXDOP 1 را حذف کردی اما اجرا هنوز سریالی است. چرا؟",
        "حذف محدودیت فقط امکان انتخاب را باز می‌گذارد. برای شش ردیف، هزینهٔ هماهنگی چند رشته می‌تواند از کل کار بیشتر باشد. در دادهٔ بزرگ زمان سپری‌شده و CPU را با هم بسنج.",
    ],
    "3-22": [
        "تبدیل ضمنی را دقیقاً کجا جست‌وجو می‌کنی؟",
        "در Predicate پلان به دنبال CONVERT_IMPLICIT روی Status بگرد. هر دو نسخه باید چهار ردیف بدهند. نوع داده و collation روی امکان استفاده از مسیر جست‌وجو اثر می‌گذارند.",
    ],
    "4-1": [
        "اگر حساب مقصد وجود نداشته باشد، چرا تراکنش به تنهایی کافی نیست؟",
        "به‌روزرسانی صفر ردیف خطای SQL نیست. تعداد ردیف را بلافاصله بررسی کن و در صورت شکست کل انتقال را برگردان. با مقصد معتبر مجموع دو حساب باید ۱۵۰۰ بماند.",
    ],
    "4-2": [
        "بین خواندن و COMMIT نشستی دیگر می‌خواهد سفارش ۶۰۰ واحدی درج کند. چه انتظاری داری؟",
        "با SERIALIZABLE درج منطبق باید تا پایان تراکنش صبر کند. دامنهٔ واقعی قفل‌ها به ایندکس و پلان بستگی دارد. برای دیدن انتظار، COMMIT را جدا اجرا کن.",
    ],
    "4-3": [
        "نشست دوم مقدار صفر را دید. بعد از برگشت نشست اول چه مقداری در جدول است؟",
        "موجودی اولیهٔ ۱۰۰۰ برمی‌گردد. گزارشی که در فاصلهٔ بین UPDATE و ROLLBACK صفر ثبت کرده، از وضعیتی استفاده کرده که هرگز تأیید نشده است.",
    ],
    "4-4": [
        "چگونه بدون تغییر هیچ‌یک از سه سفارش قبلی، شمارش دوم را به چهار برسانی؟",
        "در نشست دوم یک سفارش جدید با مبلغ ۷۰۰ درج و تأیید کن. در READ COMMITTED خواندن دوم مجموعهٔ تازه‌ای می‌بیند. بعد از آزمایش ردیف افزوده‌شده را پاک کن.",
    ],
    "4-5": [
        "اگر تعداد ردیف‌ها ثابت بماند و فقط موجودی تغییر کند، چه پدیده‌ای رخ داده؟",
        "همان شناسه دو بار خوانده شده و مقدار تأییدشدهٔ متفاوتی دارد. با REPEATABLE READ در نشست اول، نویسنده برای تغییر آن ردیف منتظر می‌ماند. قبل از ادامه نشست اول را تمام کن.",
    ],
    "4-6": [
        "آیا می‌توان از قبل گفت کدام نشست قربانی می‌شود؟",
        "فقط ترتیب شروع کافی نیست. اولویت بن‌بست و هزینهٔ برگشت مؤثرند. برای حذف چرخه در این مثال، هر دو تراکنش حساب ۱ را پیش از حساب ۲ بگیرند.",
    ],
    "4-7": [
        "چرا ممکن است نشست مسدودکننده در فهرست درخواست‌های فعال دیده نشود؟",
        "نشست می‌تواند بدون اجرای دستور تازه، تراکنش باز داشته باشد. blocking_session_id را در sys.dm_exec_sessions با وضعیت نشست و تعداد تراکنش‌های باز تطبیق بده.",
    ],
    "4-8": [
        "برای مشاهدهٔ قفل به‌روزرسانی، گزارش را چه زمانی اجرا می‌کنی؟",
        "در همان نشست پس از BEGIN TRAN و UPDATE و پیش از ROLLBACK اجرا کن. روی دو حساب انتظار تشدید قفل نداشته باش. تعداد قفل‌ها به تنهایی وقوع تشدید را ثابت نمی‌کند.",
    ],
    "4-9": [
        "چطور خروجی صفر را در UPDATE مشروط بازتولید می‌کنی؟",
        "بین خواندن نسخه و نوشتن، در نشست دیگر همان ردیف را تغییر بده. برای حفظ متغیر، در یک batch با WAITFOR DELAY مکث کن. صفر یعنی ردیف با نسخهٔ قبلی پیدا نشد. داده را دوباره بخوان.",
    ],
    "4-10": [
        "چرا هنگام انتظار برای تأیید کاربر نباید این تراکنش را باز نگه داری؟",
        "قفل تا پایان تراکنش می‌تواند نویسندهٔ بعدی را متوقف کند. ورودی را پیش از BEGIN TRAN بگیر و شرط موجودی را در خود UPDATE دوباره بررسی کن.",
    ],
    "4-11": [
        "پس از فعال‌سازی RCSI، آیا دو SELECT در یک تراکنش حتماً یک موجودی می‌بینند؟",
        "هر دستور تصویر خودش را دارد. اگر بین دو خواندن تغییر تأیید شود، دستور دوم می‌تواند مقدار تازه را ببیند. برای آزمایش از مراحل درس خواندن تکرارناپذیر استفاده کن.",
    ],
    "4-12": [
        "اگر بین دو SELECT حساب ۱ به ۸۰۰ تغییر کند، نشست SNAPSHOT چه می‌بیند؟",
        "اگر اولین خواندن ۱۰۰۰ بوده، خواندن دوم هم ۱۰۰۰ است. بعد از COMMIT در یک دستور تازه ۸۰۰ دیده می‌شود. در صورت تلاش برای تغییر همان ردیف، تعارض نوشتن را مدیریت کن.",
    ],
    "4-13": [
        "با موجودی‌های اولیهٔ ۱۰۰۰ و ۵۰۰، بعد از COMMIT چه می‌ماند؟",
        "افزایش اول پیش از نقطهٔ بازگشت بوده و حفظ می‌شود. افزایش دوم برمی‌گردد. مانده‌ها ۱۰۱۰ و ۵۰۰ می‌شوند. ذخیرهٔ نقطه، تراکنش مستقلی ایجاد نمی‌کند.",
    ],
    "4-14": [
        "اگر log_reuse_wait_desc برابر ACTIVE_TRANSACTION بود، اول چه چیزی را بررسی می‌کنی؟",
        "قدیمی‌ترین تراکنش باز را با DBCC OPENTRAN در دیتابیس تمرینی بررسی کن. آزاد شدن فضا برای استفادهٔ مجدد با کوچک شدن فایل روی دیسک فرق دارد.",
    ],
    "5-1": [
        "تاریخ دقیق اول ژانویهٔ ۲۰۲۷ در کدام بخش است؟",
        "با RANGE RIGHT مرز آغاز بخش بعدی است. SELECT $PARTITION.pf_Date('20270101') مقدار ۳ را می‌دهد. هر سه بخش نمونه روی PRIMARY هستند.",
    ],
    "5-2": [
        "اگر پس از تغییر وضعیت فقط جدول جاری را بخوانی چه چیزی از دست می‌رود؟",
        "وضعیت فعلی Running است. با AS OF در لحظهٔ ثبت‌شده Idle را می‌بینی. برای مشاهدهٔ هر دو بازه از FOR SYSTEM_TIME ALL استفاده کن و بر اساس ValidFrom مرتب کن.",
    ],
    "5-3": [
        "مصرف‌کننده پس از نوشتن خروجی و پیش از ثبت موقعیت متوقف شد. هنگام شروع مجدد چه خطری وجود دارد؟",
        "ممکن است همان تغییرها دوباره برسند. پردازش مقصد را در برابر تکرار مقاوم کن و فقط پس از موفقیت موقعیت را جلو ببر. اگر بازه از نگهداری خارج شده باشد همگام‌سازی اولیه لازم است.",
    ],
    "5-4": [
        "چرا با اتصال داخلی تغییرات به Orders، حذف‌ها گم می‌شوند؟",
        "کلید حذف‌شده در جدول جاری وجود ندارد. از CHANGETABLE به جدول اصلی LEFT JOIN بزن و SYS_CHANGE_OPERATION را بخوان. پیش از شروع، اعتبار نسخهٔ قبلی را با حداقل نسخهٔ معتبر بسنج.",
    ],
    "5-5": [
        "شمارنده بعد از راه‌اندازی مجدد باید باقی بماند. کدام گزینه مهم است؟",
        "SCHEMA_AND_DATA ماندگاری داده را درخواست می‌کند. در SCHEMA_ONLY ساختار باقی می‌ماند و داده پس از راه‌اندازی مجدد خالی خواهد بود. برای آزمایش از سرور اشتراکی استفاده نکن.",
    ],
    "5-6": [
        "چرا ممکن است بلافاصله پس از ساخت ایندکس، جست‌وجوی Ali نتیجه ندهد؟",
        "جمعیت‌سازی اولیه ممکن است هنوز تمام نشده باشد. وضعیت را با FULLTEXTCATALOGPROPERTY('SearchCatalog','PopulateStatus') بررسی کن. جست‌وجوی واژه با جست‌وجوی زیررشته فرق دارد.",
    ],
    "5-7": [
        "چرا صرفه‌جویی حجمی به تنهایی برای انتخاب PAGE کافی نیست؟",
        "اندازهٔ برآوردی را در کنار CPU و خواندن منطقی گزارش پرتکرار و هزینهٔ درج ثبت کن. روی شش ردیف، گرد شدن اندازه به صفحه می‌تواند تفاوت را پنهان کند.",
    ],
    "5-8": [
        "آیا دیدن نام انتشار ثابت می‌کند مشترک آخرین تغییر را گرفته است؟",
        "این خروجی فقط تنظیمات انتشار را نشان می‌دهد. در محیط پیکربندی‌شده، تأخیر و خطای عامل توزیع و رسیدن یک تغییر آزمایشی به مشترک را جداگانه بررسی کن.",
    ],
    "5-9": [
        "اگر صف ارسال کوچک ولی صف redo رو به رشد باشد، کدام مرحله عقب است؟",
        "گزارش لاگ به ثانویه رسیده اما اعمال آن روی صفحات عقب افتاده است. روند redo_queue_size را کنار redo_rate در چند نمونه ببین. یک تصویر لحظه‌ای برای تخمین زمان کافی نیست.",
    ],
    "5-10": [
        "آیا وجود WorkQueue برای تحویل پیام کافی است؟",
        "صف مقصد ذخیره‌سازی است. نوع پیام، قرارداد، سرویس و گفت‌وگو هم لازم‌اند. برای مصرف مطمئن، دریافت پیام و تغییر کسب‌وکار را در یک تراکنش هماهنگ کن.",
    ],
    "5-11": [
        "اگر شناسهٔ مشتری در نشست تنظیم نشده باشد چه می‌شود؟",
        "مقایسه با مقدار تهی برقرار نمی‌شود. در نمونه ابتدا سه سفارش علی و سپس با پاک کردن مقدار نشست صفر ردیف ببین. برنامه باید هویت را از منبع معتبر تعیین کند. فیلتر خواندن به تنهایی تضمین اعتبار نوشتن نیست.",
    ],
    "5-12": [
        "برای حفظ ترتیب نمونه‌برداری حسگر، کدام ستون را در خروجی نگه می‌داری؟",
        "OPENJSON برای آرایه کلیدهای متنی ۰ و ۱ می‌دهد. با ORDER BY CONVERT(int,[key]) مرتب کن تا اندیس ۱۰ پیش از ۲ قرار نگیرد. مقدارها ۱۲ و ۱۵ هستند.",
    ],
    "5-13": [
        "آیا IsDescendantOf برای تشخیص فرزند مستقیم کافی است؟",
        "این متد خود گره و همهٔ زیرشاخه‌ها را پوشش می‌دهد. برای فرزند مستقیم شرط @child.GetAncestor(1) = @root را بررسی کن.",
    ],
    "5-14": [
        "اگر جهت یال را در الگوی MATCH برعکس کنی، خروجی چه تغییری دارد؟",
        "با الگوی b به a و همان ترتیب ستون‌های a.Name و b.Name نتیجه Sara و Ali است. برای اثبات رابطهٔ دوطرفه باید وجود یال معکوس را جداگانه بررسی کنی.",
    ],
};
const getLesson = (id) => all.find((l) => l.id === id);
Object.assign(getLesson("1-1"), {
    fa: "تیم فروش می‌خواهد بداند هر مشتری چند سفارش به مبلغ حداقل ۵۰۰ ثبت کرده است. ابتدا مشخص کن کدام سفارش‌ها وارد گزارش می‌شوند. به این مجموعه نام Expensive بده. حالا در پرس‌وجوی بیرونی هر ردیف هنوز یک سفارش است و با گروه‌بندی، به یک ردیف برای هر مشتری می‌رسی. مشتری بدون سفارش واجد شرایط در این خروجی جایی ندارد.",
    sql: `;WITH Expensive AS (
    SELECT Id, CustomerId
    FROM dbo.Orders
    WHERE Amount >= 500
)
SELECT CustomerId, COUNT(*) AS Total
FROM Expensive
GROUP BY CustomerId
ORDER BY CustomerId;`,
    out: "Expensive contains orders 2, 4 and 5. CustomerId 1 → 1 order, CustomerId 2 → 2 orders.",
});
getLesson("1-2").sql = getLesson("1-2").sql.replace("Tree OPTION", "Tree ORDER BY Depth, Id OPTION");
getLesson("1-3").sql = getLesson("1-3").sql.replace("FROM Orders;", "FROM Orders ORDER BY CustomerId, Id;");
getLesson("1-10").sql = getLesson("1-10").sql.replace("IsCustomerTotal", "IsCustomerGroupedAway");
getLesson("2-6").sql = getLesson("2-6").sql.replace("PERSISTED;", "PERSISTED;\nGO");
getLesson("4-1").sql = `SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRAN;
    UPDATE dbo.Accounts SET Balance -= 100
    WHERE Id = 1 AND Balance >= 100;
    IF @@ROWCOUNT <> 1 THROW 50001, 'Debit failed', 1;
    UPDATE dbo.Accounts SET Balance += 100 WHERE Id = 2;
    IF @@ROWCOUNT <> 1 THROW 50002, 'Credit failed', 1;
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    THROW;
END CATCH;`;
const read = "SET TRANSACTION ISOLATION LEVEL READ COMMITTED;\nBEGIN TRAN;\n",
    countOrders = "SELECT COUNT(*) FROM dbo.Orders WHERE Amount >= 500;",
    balance = "SELECT Balance FROM dbo.Accounts WHERE Id = 1;",
    change = (i) => "UPDATE dbo.Accounts SET Balance += 1 WHERE Id = " + i + ";";
const sessions = {
    "4-3": [
        ["A", "BEGIN TRAN;\nUPDATE dbo.Accounts SET Balance = 0 WHERE Id = 1;"],
        ["B", "SELECT Balance FROM dbo.Accounts WITH (NOLOCK) WHERE Id = 1;"],
        ["A", "ROLLBACK;"],
        ["B", balance],
    ],
    "4-4": [
        ["A", read + countOrders],
        ["B", "INSERT dbo.Orders VALUES (7, 1, 700, 'Paid', '20260106');"],
        ["A", countOrders + "\nCOMMIT;"],
        ["B", "-- Only remove the test row after a successful insert.\nDELETE dbo.Orders WHERE Id = 7;"],
    ],
    "4-5": [
        ["A", read + balance],
        ["B", "UPDATE dbo.Accounts SET Balance = 800 WHERE Id = 1;"],
        ["A", balance + "\nCOMMIT;"],
        ["B", "UPDATE dbo.Accounts SET Balance = 1000 WHERE Id = 1;"],
    ],
    "4-6": [
        ["A", "BEGIN TRAN;\n" + change(1)],
        ["B", "BEGIN TRAN;\n" + change(2)],
        ["A", change(2) + " -- While this waits, run step 4."],
        ["B", change(1)],
        ["A + B", "IF @@TRANCOUNT > 0 ROLLBACK;"],
    ],
};
getLesson("5-2").sql =
    getLesson("5-2").sql.split("SELECT")[0] +
    `GO
-- Use autocommit mode.
INSERT dbo.AssetState (Id, State) VALUES (1, 'Idle');
DECLARE @before datetime2 = SYSUTCDATETIME();
WAITFOR DELAY '00:00:01';
UPDATE dbo.AssetState SET State = 'Running' WHERE Id = 1;
SELECT * FROM dbo.AssetState FOR SYSTEM_TIME AS OF @before;
SELECT * FROM dbo.AssetState;`;
getLesson("5-2").out = "The first query returns Idle. The current row shows Running.";
getLesson("5-11").sql +=
    "\nEXEC sys.sp_set_session_context @key=N'CustomerId', @value=NULL;\nSELECT * FROM dbo.Orders;\nGO\nDROP SECURITY POLICY dbo.OrderPolicy;\nDROP FUNCTION dbo.CustomerFilter;";
getLesson("5-11").out =
    "With customer 1 selected, only orders 1, 2 and 3 appear. Clearing the context hides all rows. The last batch removes the lab policy.";
quizzes.forEach((q, i) =>
    q.push(
        ...[
            [
                [
                    "How many orders survive Amount >= 500?",
                    ["2", "3", "4"],
                    1,
                    "Orders 2, 4 and 5 qualify. Order 5 is exactly on the boundary.",
                ],
                [
                    "Which customer disappears under CROSS APPLY to their latest order?",
                    ["Ali", "Sara", "Mina"],
                    2,
                    "Mina has no matching order.",
                ],
            ],
            [
                [
                    "An UPDATE changes two amounts. How many audit rows should the example write?",
                    ["1", "2", "0"],
                    1,
                    "The trigger joins two before and after pairs.",
                ],
                [
                    "What happens to a sequence value after rollback?",
                    ["It stays consumed", "It is always reused", "It becomes NULL"],
                    0,
                    "Sequence allocation is independent of the transaction.",
                ],
            ],
            [
                [
                    "Why might six orders be scanned despite an index?",
                    ["Scans always win", "Reading a few pages may cost less", "Indexes require a hint"],
                    1,
                    "A scan can avoid extra lookups for such a small table.",
                ],
                [
                    "What should you compare to check a row estimate?",
                    ["Plan colour", "CPU count", "Actual rows at the same operator"],
                    2,
                    "Account for the number of executions as well.",
                ],
            ],
            [
                [
                    "The destination UPDATE affects zero rows. What protects the transfer?",
                    ["COMMIT alone", "Check row count and roll back", "A longer timeout"],
                    1,
                    "Zero matching rows need not raise a SQL error.",
                ],
                [
                    "What survives rollback to OptionalStep and then COMMIT?",
                    ["Only the first increase", "Both increases", "Neither increase"],
                    0,
                    "The first change precedes the savepoint.",
                ],
            ],
            [
                [
                    "Which partition contains 2027-01-01 in the lab?",
                    ["1", "2", "3"],
                    2,
                    "RANGE RIGHT includes the boundary in the next partition.",
                ],
                [
                    "How do you retain deletes during Change Tracking sync?",
                    ["Use INNER JOIN", "Keep changed keys with LEFT JOIN", "Read the base table only"],
                    1,
                    "Deleted rows have no match in the current table.",
                ],
            ],
        ][i],
    ),
);

const projects = [
    [
        "Sales dashboard",
        "یک ردیف برای هر مشتری بساز. مجموع خرید پرداخت‌شده و آخرین شناسهٔ سفارش پرداخت‌شده را کنار هم نشان بده. مشتری بدون پرداخت را هم با مبلغ صفر نگه دار.",
        `;WITH Paid AS (
    SELECT CustomerId, Id,
        SUM(Amount) OVER (PARTITION BY CustomerId) AS Total,
        ROW_NUMBER() OVER (
            PARTITION BY CustomerId ORDER BY CreatedAt DESC, Id DESC
        ) AS rn
    FROM dbo.Orders
    WHERE Status = 'Paid'
)
SELECT c.Name, COALESCE(p.Total, 0) AS PaidTotal, p.Id AS Latest
FROM dbo.Customers AS c
LEFT JOIN Paid AS p ON p.CustomerId = c.Id AND p.rn = 1
ORDER BY c.Id;`,
        "چهار ردیف با مجموع‌های ۷۲۰، ۹۰۰، ۲۰۰ و صفر. شناسه‌ها به ترتیب ۲، ۴، ۶ و NULL هستند. انتقال شرط rn به WHERE مینا را حذف می‌کند.",
    ],
    [
        "Reusable customer statement",
        "یک تابع جدولی بساز که سفارش‌های بازهٔ زمانی دلخواه را برگرداند. سپس با یک فراخوانی، جمع هر مشتری را برای دو روز نخست ژانویه محاسبه کن.",
        `CREATE OR ALTER FUNCTION dbo.StatementRows
    (@start date, @endExclusive date)
RETURNS TABLE AS RETURN (
    SELECT CustomerId, Id, Amount
    FROM dbo.Orders
    WHERE CreatedAt >= @start AND CreatedAt < @endExclusive
);
GO
SELECT CustomerId, SUM(Amount) AS Total
FROM dbo.StatementRows('20260101', '20260103')
GROUP BY CustomerId;`,
        "علی ۷۲۰ و سارا ۹۰۰. سفارش ۳ دقیقاً روی مرز پایانی است و وارد گزارش نمی‌شود.",
    ],
    [
        "Index experiment",
        "روی یک کپی موقت با ۶۰ هزار ردیف، سفارش‌های یک مشتری را در بازهٔ زمانی پیدا کن. تغییر خواندن منطقی و حذف یا باقی ماندن Sort را پس از ساخت ایندکس ثبت کن.",
        `;WITH Digit(n) AS (
    SELECT n FROM (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9)) d(n)
)
SELECT o.CustomerId + 4*(a.n+10*b.n+100*c.n) AS CustomerId,
       DATEADD(day, x.n, o.CreatedAt) AS CreatedAt, o.Amount
INTO #Bench
FROM dbo.Orders o
CROSS JOIN Digit a CROSS JOIN Digit b
CROSS JOIN Digit c CROSS JOIN Digit x;

SET STATISTICS IO ON;
SELECT CreatedAt, Amount FROM #Bench
WHERE CustomerId = 1 AND CreatedAt < '20260104'
ORDER BY CreatedAt;

CREATE INDEX IX_Bench ON #Bench(CustomerId, CreatedAt) INCLUDE (Amount);

SELECT CreatedAt, Amount FROM #Bench
WHERE CustomerId = 1 AND CreatedAt < '20260104'
ORDER BY CreatedAt;
SET STATISTICS IO OFF;
DROP TABLE #Bench;`,
        "در هر دو اجرا باید شش ردیف بگیری. در SSMS پیش از اجرا پلان واقعی را فعال کن. در Messages خواندن جدول موقت را برای دو SELECT نهایی مقایسه کن و خواندن مربوط به ساخت ایندکس را جدا نگه دار.",
    ],
    [
        "Transfer failure test",
        "در دیتابیس تمرینی انتقال به حساب ناموجود ۹۹ را امتحان کن. آزمایش باید بدون تغییر دائمی تمام شود و مانده‌ها را پیش و پس از خطا نشان بدهد.",
        `SET XACT_ABORT ON;
SELECT Id, Balance FROM dbo.Accounts;
BEGIN TRY
    BEGIN TRAN;
    UPDATE dbo.Accounts SET Balance -= 100 WHERE Id = 1;
    IF @@ROWCOUNT <> 1 THROW 50001, 'Missing source', 1;
    UPDATE dbo.Accounts SET Balance += 100 WHERE Id = 99;
    IF @@ROWCOUNT <> 1 THROW 50002, 'Missing destination', 1;
    ROLLBACK; -- dry run even if the destination exists
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    SELECT ERROR_NUMBER() AS ErrorNumber;
END CATCH;
SELECT Id, Balance FROM dbo.Accounts;`,
        "در پنجره‌ای بدون تراکنش باز شروع کن. با دادهٔ پایه خطای ۵۰۰۰۲ و همان مانده‌های ۱۰۰۰ و ۵۰۰ را می‌بینی. جمع ثابت به تنهایی کافی نیست، ماندهٔ هر حساب را کنترل کن.",
    ],
    [
        "Sensor data pipeline",
        "یک آرایهٔ JSON از خوانش‌های حسگر را به ردیف تبدیل کن. میانگین داده‌های معتبر و تعداد ورودی‌های معیوب را طوری گزارش بده که مقدار خراب محاسبه را متوقف نکند.",
        `DECLARE @doc nvarchar(max) =
    N'{"device":"A1","readings":[12,"bad",15,null]}';
WITH Parsed AS (
    SELECT TRY_CONVERT(decimal(10,2), value) AS Reading
    FROM OPENJSON(@doc, '$.readings')
)
SELECT JSON_VALUE(@doc, '$.device') AS Device,
       AVG(Reading) AS MeanReading,
       COUNT(*) - COUNT(Reading) AS MissingOrInvalid
FROM Parsed;`,
        "در سطح سازگاری ۱۳۰ یا بالاتر، حسگر A1 میانگین ۱۳٫۵ دارد. دو ورودی نامعتبر یا خالی‌اند. تبدیل NULL به صفر پیش از AVG میانگین را تغییر می‌دهد.",
    ],
];
// Keep the six-row examples deterministic. Use the skewed dataset for plan reuse.
function lessonDatabase(id){
 if(['3-10','3-12'].includes(id))return 'PerformanceLab'
 return ({4:'ConcurrencyLab',5:'ArchitectureLab'})[id.split('-')[0]]||'SqlLearning'
}
for(const lesson of all)lesson.sql=lesson.sql.replaceAll('ALTER DATABASE SqlLearning','ALTER DATABASE '+lessonDatabase(lesson.id))
getLesson('5-3').sql=getLesson('5-3').sql.replace('EXEC sys.sp_cdc_enable_db;', '-- Database capture is enabled by the sandbox administrator.\nIF NOT EXISTS (SELECT 1 FROM sys.tables WHERE object_id=OBJECT_ID(N\'dbo.Orders\') AND is_tracked_by_cdc=1)')
getLesson('5-8').sql=`SELECT name, is_published, is_subscribed, is_distributor
FROM sys.databases WHERE database_id=DB_ID();
IF DATABASEPROPERTYEX(DB_NAME(),'IsPublished')=1
    EXEC sp_helppublication;`
getLesson('5-8').out='The standalone lab returns publication flags. Publication details require a configured publisher.'
getLesson('5-9').sql="SELECT SERVERPROPERTY('IsHadrEnabled') AS IsHadrEnabled;\n"+getLesson('5-9').sql
getLesson('5-9').out='The standalone lab has no availability replicas. A configured availability group provides queue and health metrics.'
// Separate compilation from index creation and wait for asynchronous population.
getLesson('5-6').sql=`IF NOT EXISTS(SELECT 1 FROM sys.fulltext_catalogs WHERE name='SearchCatalog')
    CREATE FULLTEXT CATALOG SearchCatalog;
GO
IF NOT EXISTS(SELECT 1 FROM sys.fulltext_indexes WHERE object_id=OBJECT_ID('dbo.Customers'))
    CREATE FULLTEXT INDEX ON dbo.Customers(Name LANGUAGE 1033)
        KEY INDEX PK_Customers ON SearchCatalog;
GO
DECLARE @tries int = 0;
WHILE ISNULL(OBJECTPROPERTYEX(OBJECT_ID('dbo.Customers'),'TableFulltextItemCount'),0) = 0 AND @tries < 60
BEGIN
    WAITFOR DELAY '00:00:00.250';
    SET @tries += 1;
END;
SELECT * FROM dbo.Customers WHERE CONTAINS(Name, '"Ali"');`
getLesson('4-11').sql=getLesson('4-11').sql.replace('READ_COMMITTED_SNAPSHOT ON','READ_COMMITTED_SNAPSHOT ON WITH NO_WAIT')
getLesson('3-12').sql=getLesson('3-12').sql.replace('@CustomerId = 2','@CustomerId = 42')
getLesson('3-12').fa+=' در PerformanceLab مشتری ۱ ده‌ها هزار سفارش دارد. تخمین و تعداد واقعی ردیف‌های او را با مشتری ۴۲ مقایسه کن.'
practice['3-12']=['چرا مشتری‌های ۱ و ۴۲ را در این آزمایش مقایسه می‌کنیم؟','داده‌های PerformanceLab عمداً نامتقارن‌اند. تعداد سفارش‌های مشتری ۱ بسیار بیشتر است. پلان واقعی را برای هر دو اجرا بررسی کن و ببین آیا موتور از یک پلان یا از چند گونهٔ متفاوت استفاده کرده است.']