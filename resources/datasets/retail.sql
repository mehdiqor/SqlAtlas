CREATE TABLE Stores(Id INTEGER PRIMARY KEY, City TEXT NOT NULL);
CREATE TABLE Orders(Id INTEGER PRIMARY KEY, StoreId INTEGER REFERENCES Stores, Amount NUMERIC, Status TEXT, CreatedAt TEXT);
CREATE TABLE Products(Id INTEGER PRIMARY KEY, Name TEXT NOT NULL, CategoryId INTEGER);
CREATE TABLE OrderItems(OrderId INTEGER REFERENCES Orders, ProductId INTEGER REFERENCES Products, Quantity INTEGER);
CREATE TABLE Payments(Id INTEGER PRIMARY KEY, OrderId INTEGER REFERENCES Orders, Method TEXT, Amount NUMERIC, Status TEXT);
CREATE TABLE Refunds(Id INTEGER PRIMARY KEY, PaymentId INTEGER REFERENCES Payments, Amount NUMERIC);
CREATE TABLE Inventory(StoreId INTEGER REFERENCES Stores, ProductId INTEGER REFERENCES Products, OnHand INTEGER, ReorderLevel INTEGER, PRIMARY KEY(StoreId,ProductId));
CREATE INDEX IX_Orders_StoreId ON Orders(StoreId);
INSERT INTO Stores VALUES (1,'Tehran'),(2,'Yazd'),(3,'Shiraz');
INSERT INTO Products VALUES (1,'Nova',1),(2,'Axis',1),(3,'Flux',2),(4,'Peak',2);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<600)
INSERT INTO Orders SELECT i, 1+i%3, 10+(i*37)%1200, CASE WHEN i%7=0 THEN 'Pending' ELSE 'Paid' END, date('2025-01-01','+'||i||' days') FROM n;
INSERT INTO OrderItems SELECT Id, 1+Id%4, 1+Id%5 FROM Orders;
INSERT INTO Payments SELECT Id, Id, CASE WHEN Id%2=0 THEN 'Card' ELSE 'Cash' END, Amount, 'Captured' FROM Orders WHERE Status='Paid';
INSERT INTO Refunds SELECT Id, Id, Amount/5 FROM Payments WHERE Id%11=0;
INSERT INTO Inventory SELECT Stores.Id, Products.Id, (Stores.Id*Products.Id)%8, 4 FROM Stores CROSS JOIN Products;