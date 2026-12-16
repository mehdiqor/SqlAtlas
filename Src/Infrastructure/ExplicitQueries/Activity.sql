SELECT s.session_id,DB_NAME(s.database_id),ISNULL(r.status,s.status),
       s.open_transaction_count, r.blocking_session_id,r.wait_type, r.wait_time, r.total_elapsed_time
FROM sys.dm_exec_sessions AS s
LEFT JOIN sys.dm_exec_requests AS r ON s.session_id=r.session_id
WHERE s.program_name='SqlAtlas' AND s.session_id<>@@SPID
  AND s.login_name LIKE 'Student[_]%'
ORDER BY s.session_id;