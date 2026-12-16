INSERT Customers SELECT value, CONCAT('Buyer ',value) FROM GENERATE_SERIES(5,10000);
INSERT Orders
SELECT value, IIF(value%3=0,1,5+value%9996), value%9999+1,
 IIF(value%19=0,'Pending','Paid'), DATEADD(minute,value*7,'20200101')
FROM GENERATE_SERIES(7,250006);
CREATE INDEX IX_Orders_CustomerId ON dbo.Orders(CustomerId);
GO
CREATE OR ALTER PROCEDURE dbo.GetOrders @CustomerId int
AS SELECT * FROM dbo.Orders WHERE CustomerId=@CustomerId;