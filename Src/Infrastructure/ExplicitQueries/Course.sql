CREATE TABLE dbo.Customers (
 Id int CONSTRAINT PK_Customers PRIMARY KEY,
 Name nvarchar(100) NOT NULL
);
CREATE TABLE dbo.Orders (
 Id int CONSTRAINT PK_Orders PRIMARY KEY,
 CustomerId int NOT NULL REFERENCES dbo.Customers(Id),
 Amount decimal(12,2) NOT NULL,
 Status varchar(12) NOT NULL,
 CreatedAt datetime2 NOT NULL
);
CREATE TABLE dbo.Assets (
 Id int PRIMARY KEY, ParentId int NULL REFERENCES dbo.Assets(Id),
 Name nvarchar(100) NOT NULL
);
CREATE TABLE dbo.Accounts (
 Id int PRIMARY KEY, Balance decimal(12,2) NOT NULL CHECK (Balance >= 0),
 Version rowversion
);
CREATE TABLE dbo.OrderAudit (
 AuditId int IDENTITY PRIMARY KEY, OrderId int NOT NULL,
 OldAmount decimal(12,2), NewAmount decimal(12,2)
);
INSERT dbo.Customers VALUES (1,N'Ali'),(2,N'Sara'),(3,N'Reza'),(4,N'Mina');
INSERT dbo.Orders VALUES
 (1,1,120,'Paid','20260101'), (2,1,600,'Paid','20260102'),
 (3,1,80,'Pending','20260103'), (4,2,900,'Paid','20260101'),
 (5,2,500,'Pending','20260104'), (6,3,200,'Paid','20260105');
INSERT dbo.Assets VALUES (1,NULL,N'Factory'),(2,1,N'Line A'),(3,1,N'Line B'),
 (4,2,N'Pump'),(5,2,N'Motor'),(6,4,N'Sensor');
INSERT dbo.Accounts (Id,Balance) VALUES (1,1000),(2,500);