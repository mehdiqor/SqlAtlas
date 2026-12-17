CREATE TABLE Customers(Id INTEGER PRIMARY KEY, Name TEXT NOT NULL);
CREATE TABLE Orders(Id INTEGER PRIMARY KEY, CustomerId INTEGER REFERENCES Customers, Amount NUMERIC NOT NULL, Status TEXT, CreatedAt TEXT);
CREATE TABLE Accounts(Id INTEGER PRIMARY KEY, Balance NUMERIC CHECK(Balance >= 0));
CREATE TABLE Assets(Id INTEGER PRIMARY KEY, ParentId INTEGER REFERENCES Assets, Name TEXT NOT NULL);
CREATE INDEX IX_Orders_CustomerId ON Orders(CustomerId);
INSERT INTO Customers VALUES (1,'Ali'),(2,'Sara'),(3,'Reza'),(4,'Mina');
INSERT INTO Orders VALUES (1,1,120,'Paid','2026-01-01'),(2,1,600,'Paid','2026-01-02'),(3,1,80,'Pending','2026-01-03'),(4,2,900,'Paid','2026-01-01'),(5,2,500,'Pending','2026-01-04'),(6,3,200,'Paid','2026-01-05');
INSERT INTO Accounts VALUES (1,2000),(2,1500);
INSERT INTO Assets VALUES (1,NULL,'Factory'),(2,1,'Line A'),(3,1,'Line B'),(4,2,'Pump');