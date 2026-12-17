SELECT s.name AS [Schema],o.name AS ObjectName,RTRIM(o.type_desc) AS Kind,
 c.name AS ColumnName,TYPE_NAME(c.user_type_id) AS DataType,OBJECT_NAME(f.referenced_object_id) AS Target,
 COL_NAME(f.referenced_object_id,f.referenced_column_id) AS TargetColumn,
 CAST(CASE WHEN pk.column_id IS NULL THEN 0 ELSE 1 END AS bit) AS IsKey
FROM sys.objects o JOIN sys.schemas s ON o.schema_id=s.schema_id
LEFT JOIN sys.columns c ON o.object_id=c.object_id
LEFT JOIN sys.foreign_key_columns f ON f.parent_object_id=o.object_id AND f.parent_column_id=c.column_id
LEFT JOIN (SELECT i.object_id,ic.column_id FROM sys.indexes i JOIN sys.index_columns ic
 ON i.object_id=ic.object_id AND i.index_id=ic.index_id WHERE i.is_primary_key=1) pk ON pk.object_id=o.object_id AND pk.column_id=c.column_id
WHERE o.is_ms_shipped=0 AND o.type IN('U','V','P','FN','IF','TF','SO','SN','TR') AND s.name<>'cdc'
UNION ALL SELECT SCHEMA_NAME(o.schema_id),o.name,'INDEX',i.name,NULL,NULL,NULL,0
FROM sys.indexes i JOIN sys.tables o ON i.object_id=o.object_id WHERE i.name IS NOT NULL AND o.is_ms_shipped=0
ORDER BY 1,2,3