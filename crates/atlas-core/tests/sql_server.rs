use std::time::Duration;

use atlas_core::{Atlas, ConnectionOptions, Error, PlanMode, Query};
use uuid::Uuid;

fn query(sql: &str) -> Query {
    Query {
        sql: sql.into(),
        plan: PlanMode::Off,
        statistics: false,
        timeout_seconds: Some(10),
        row_limit: Some(20),
    }
}

#[tokio::test]
#[ignore = "requires ATLAS_TEST_CONNECTION for a disposable initialized SQL Server environment"]
async fn sql_server_lab() {
    let connection = std::env::var("ATLAS_TEST_CONNECTION").unwrap();
    let config = ConnectionOptions::parse(&connection, 10, true).unwrap();
    assert!(!config.test().await.unwrap().is_empty());
    let path = tempfile::tempdir().unwrap();
    let atlas = Atlas::new(path.path()).unwrap();
    atlas.configure(Some(config)).await;
    let first = Uuid::new_v4();
    let second = Uuid::new_v4();
    let dataset = "SqlLearning";
    let schema = atlas.schema(dataset.into()).await.unwrap();
    assert!(schema.rows.iter().any(|row| row[1] == "Orders"));
    let result = atlas.execute(first, dataset.into(), query("CREATE TABLE #test (v decimal(30,8));\nGO\nBEGIN TRAN; INSERT #test VALUES (123456789123456789.12345678); PRINT N'first';\nGO\nSELECT v FROM #test; SELECT @@TRANCOUNT;")).await.unwrap();
    assert_eq!(result.error, None);
    assert_eq!(result.transactions, 1);
    assert_eq!(result.results[0].rows[0][0], "123456789123456789.12345678");
    assert_eq!(result.results[1].rows[0][0], 1);
    assert!(
        result.messages.iter().any(|text| text == "first"),
        "{:?}",
        result.messages
    );
    assert_eq!(result.affected, 1);
    let other = atlas
        .execute(second, dataset.into(), query("SELECT @@TRANCOUNT"))
        .await
        .unwrap();
    assert_ne!(other.spid, result.spid);
    assert_eq!(other.transactions, 0);
    for mode in [PlanMode::Estimated, PlanMode::Actual] {
        let mut request = query("SELECT Id FROM dbo.Orders;");
        request.plan = mode;
        let result = atlas
            .execute(second, dataset.into(), request)
            .await
            .unwrap();
        assert_eq!(result.error, None);
        assert!(!result.plans.is_empty(), "{:?}", result.results);
    }
    let missing = atlas
        .execute(
            second,
            dataset.into(),
            query("PRINT N'first';\nGO\nSELECT * FROM dbo.DoesNotExist"),
        )
        .await
        .unwrap();
    assert_eq!(missing.number, Some(208));
    assert_eq!(missing.line, Some(3));

    let cancellation = async {
        tokio::time::sleep(Duration::from_millis(200)).await;
        atlas.close(first).await;
    };
    let (cancelled, _) = tokio::join!(
        atlas.execute(first, dataset.into(), query("WAITFOR DELAY '00:00:15';")),
        cancellation
    );
    assert!(matches!(cancelled, Err(Error::Cancelled)));
    let mut request = query("WAITFOR DELAY '00:00:15';");
    request.timeout_seconds = Some(1);
    assert!(matches!(
        atlas.execute(second, dataset.into(), request).await,
        Err(Error::Timeout)
    ));
    let counts = atlas
        .execute(
            Uuid::new_v4(),
            "NovaRetail".into(),
            query(
                "SELECT OBJECT_NAME(object_id), SUM(row_count)
        FROM sys.dm_db_partition_stats
        WHERE index_id IN (0,1)
        AND OBJECT_NAME(object_id) IN ('Orders','OrderItems','Payments','Shipments','Refunds')
        GROUP BY object_id ORDER BY 1 OPTION (MAXDOP 1);",
            ),
        )
        .await
        .unwrap();
    assert_eq!(counts.error, None);
    assert_eq!(
        counts.results[0].rows,
        [
            ("OrderItems", 2_000_000),
            ("Orders", 500_000),
            ("Payments", 655_345),
            ("Refunds", 45_000),
            ("Shipments", 400_000),
        ]
        .map(|(table, count)| vec![
            serde_json::Value::from(table),
            serde_json::Value::from(count)
        ])
    );

    let dataset = "ConcurrencyLab";
    let first = Uuid::new_v4();
    let second = Uuid::new_v4();
    for (id, account) in [(first, 1), (second, 2)] {
        let start = atlas
            .execute(
                id,
                dataset.into(),
                query(&format!(
                    "BEGIN TRAN; UPDATE dbo.Accounts WITH (ROWLOCK) SET Balance=Balance+1 WHERE Id={account};"
                )),
            )
            .await
            .unwrap();
        assert_eq!(start.transactions, 1);
    }
    let left = atlas.execute(
        first,
        dataset.into(),
        query("UPDATE dbo.Accounts WITH (ROWLOCK) SET Balance=Balance+1 WHERE Id=2;"),
    );
    let right = atlas.execute(
        second,
        dataset.into(),
        query("UPDATE dbo.Accounts WITH (ROWLOCK) SET Balance=Balance+1 WHERE Id=1;"),
    );
    let (left, right) = tokio::join!(left, right);
    let outcomes = [left.unwrap(), right.unwrap()];
    assert_eq!(
        outcomes
            .iter()
            .filter(|output| output.number == Some(1205))
            .count(),
        1
    );
    atlas.close(first).await;
    atlas.close(second).await;
}