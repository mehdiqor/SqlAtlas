SET NOCOUNT ON;
CREATE TABLE Stores(Id int PRIMARY KEY, City nvarchar(32), Name nvarchar(50));
INSERT Stores SELECT value, city, CONCAT('Nova ',city)
FROM GENERATE_SERIES(1,10) CROSS APPLY (VALUES(CHOOSE(value,'Tehran','Yazd','Ahvaz','Tabriz','Isfahan','Shiraz','Qom','Rasht','Karaj','Mashhad'))) s(city);

CREATE TABLE Customers(Id int PRIMARY KEY, Name nvarchar(64), City nvarchar(32), Segment varchar(12), JoinedAt date);
INSERT Customers
SELECT value, CONCAT(CHOOSE(value%5+1,'Sara','Mina','Nima','Omid','Ali'),' ',value),
 City,IIF(value<=500,'VIP',IIF(value%7=0,'Business','Retail')),DATEADD(day,-value%900,'20240101')
FROM GENERATE_SERIES(1,50000) JOIN Stores ON Stores.Id=value%10+1;

CREATE TABLE Categories(Id int PRIMARY KEY, Name nvarchar(40), ParentId int REFERENCES Categories);
INSERT Categories SELECT value, CONCAT('Collection ',value), IIF(value<=10,NULL,(value-1)%10+1)
FROM GENERATE_SERIES(1,300);
CREATE TABLE Products(Id int PRIMARY KEY, Name nvarchar(50), CategoryId int REFERENCES Categories, Price int, Cost int);
INSERT Products SELECT value, CONCAT(CHOOSE(value%6+1,'Nova','Axis','Flux','Peak','Aero','Mint'),' ',value),
 11+value%290, p, p*7/10 FROM GENERATE_SERIES(1,10000)
 CROSS APPLY (VALUES(100+value*37%1900)) x(p);
CREATE TABLE Inventory(StoreId int REFERENCES Stores, ProductId int REFERENCES Products, OnHand int, ReorderLevel int, PRIMARY KEY(StoreId,ProductId));
INSERT Inventory SELECT s.Id,p.Id,(p.Id*7+s.Id*29)%60,5+p.Id%15 FROM Stores s CROSS JOIN Products p;

CREATE TABLE Promotions(Id int PRIMARY KEY, Code varchar(20), DiscountPct int);
INSERT Promotions VALUES(1,'Welcome',10),(2,'Festival',15),(3,'VIP',25);
CREATE TABLE Orders(Id int PRIMARY KEY, CustomerId int NOT NULL REFERENCES Customers, StoreId int REFERENCES Stores,
 CreatedAt datetime2 NOT NULL, PromoId int NULL REFERENCES Promotions, Status varchar(12), Channel varchar(10), Amount decimal(14,2) NOT NULL);
INSERT Orders WITH (TABLOCK)
SELECT value, IIF(value%7=0,1,1+value*379%49000), 1+(value/17)%10,
 DATEADD(minute,value*2+value/10,'20240101'),IIF(value%4=0,value%3+1,NULL),
 CASE WHEN value%13=0 THEN 'Cancelled' WHEN value%11=0 THEN 'Pending' ELSE 'Paid' END,
 CHOOSE(value%3+1,'App','Web','Store'),0
FROM GENERATE_SERIES(1,500000);
CREATE TABLE OrderItems(OrderId int REFERENCES Orders, ProductId int REFERENCES Products,
 Quantity int CHECK(Quantity>0), UnitPrice int, PRIMARY KEY(OrderId,ProductId));
INSERT OrderItems WITH (TABLOCK)
SELECT o.Id,p.Id,1+(o.Id+line.n)%3,p.Price FROM Orders o CROSS JOIN (VALUES(0),(1),(2),(3)) line(n)
JOIN Products p ON p.Id=1+(o.Id*113+line.n*331)%9991;
WITH amounts AS (SELECT OrderId,SUM(Quantity*UnitPrice) AS gross FROM OrderItems GROUP BY OrderId)
UPDATE o SET Amount=ROUND(a.gross*(100-ISNULL(p.DiscountPct,0))/100.0,2)
FROM Orders o JOIN amounts a ON a.OrderId=o.Id LEFT JOIN Promotions p ON o.PromoId=p.Id;
CREATE INDEX IX_OrderDate ON Orders(CustomerId,CreatedAt) INCLUDE(Amount,Status);

CREATE TABLE Payments(Id int PRIMARY KEY, OrderId int REFERENCES Orders, Method varchar(12), Amount decimal(14,2), Status varchar(12), PaidAt datetime2);
INSERT Payments
SELECT Id,Id,CHOOSE(Id%3+1,'Card','Wallet','Transfer'),Amount-IIF(Status='Paid' AND Id%5=0,FLOOR(Amount/3),0),
 IIF(Status='Paid','Captured','Failed'),DATEADD(minute,2,CreatedAt) FROM Orders
UNION ALL SELECT Id+500000,Id,'Wallet',FLOOR(Amount/3),'Captured',DATEADD(minute,1,CreatedAt) FROM Orders WHERE Status='Paid' AND Id%5=0
UNION ALL SELECT Id+1000000,Id,'Card',Amount,'Failed',CreatedAt FROM Orders WHERE Id%7=0;
CREATE INDEX IX_ByOrder ON Payments(OrderId);
CREATE TABLE Refunds(Id int PRIMARY KEY, PaymentId int REFERENCES Payments, Amount decimal(14,2), Reason nvarchar(32), RefundedAt datetime2);
INSERT Refunds SELECT TOP (45000) Id,Id,IIF(Id%2=0,Amount,Amount/2),IIF(Id%3=0,'Late','Damaged'),DATEADD(day,12,PaidAt)
 FROM Payments WHERE Status='Captured' AND Id<=500000 ORDER BY Id*17%499979;
CREATE TABLE Shipments(OrderId int PRIMARY KEY REFERENCES Orders, Carrier varchar(20), ShippedAt datetime2, DeliveredAt datetime2 NULL);
INSERT Shipments SELECT TOP(400000) Id, IIF(Id%2=0,'Post','Express'), DATEADD(day,1,CreatedAt),
 IIF(Id%23=0,NULL,DATEADD(day,2+Id%8,CreatedAt)) FROM Orders WHERE Status='Paid' ORDER BY Id;