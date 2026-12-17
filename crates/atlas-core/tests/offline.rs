use std::{collections::BTreeMap, time::Duration};

use atlas_core::{Atlas, Error, PlanMode, Query, storage::Storage};
use serde_json::json;
use uuid::Uuid;

const DATASET: &str = "SqlLearning";

fn query(sql: &str) -> Query {
    Query {
        sql: sql.into(),
        plan: PlanMode::Off,
        statistics: false,
        timeout_seconds: Some(5),
        row_limit: Some(2),
    }
}

#[tokio::test]
async fn separate_sessions_preserve_state_and_rollback_on_close() {
    let path = tempfile::tempdir().unwrap();
    let atlas = Atlas::new(path.path()).unwrap();
    let first = Uuid::new_v4();
    let second = Uuid::new_v4();
    let result = atlas.execute(first, DATASET.into(), query("CREATE TEMP TABLE sample(v); INSERT INTO sample VALUES (42); BEGIN; UPDATE Accounts SET Balance=999 WHERE Id=1; SELECT v FROM sample; SELECT Balance FROM Accounts WHERE Id=1;")).await.unwrap();
    assert_eq!(result.error, None);
    assert_eq!(result.transactions, 1);
    assert_eq!(result.affected, 2);
    assert_eq!(result.results[0].rows[0][0], 42);
    assert_eq!(result.results[1].rows[0][0], 999);
    let independent = atlas
        .execute(
            second,
            DATASET.into(),
            query("SELECT Balance FROM Accounts WHERE Id=1;"),
        )
        .await
        .unwrap();
    assert_eq!(independent.error, None);
    assert_eq!(independent.results[0].rows[0][0], 2000);
    atlas.close(first).await;
    let reopened = atlas
        .execute(first, DATASET.into(), query("SELECT * FROM sample;"))
        .await
        .unwrap();
    assert!(reopened.error.is_some());
    let saved = atlas
        .execute(
            second,
            DATASET.into(),
            query("SELECT Balance FROM Accounts WHERE Id=1;"),
        )
        .await
        .unwrap();
    assert_eq!(saved.results[0].rows[0][0], 2000);
}

#[tokio::test]
async fn plans_limits_reset_and_application_database_boundary() {
    let path = tempfile::tempdir().unwrap();
    let atlas = Atlas::new(path.path()).unwrap();
    let storage = Storage::new(path.path()).unwrap();
    let values = BTreeMap::from([("atlas.language".to_owned(), json!("fa"))]);
    storage.save(values.clone(), false).unwrap();
    let id = Uuid::new_v4();
    let schema = atlas.schema(DATASET.into()).await.unwrap();
    assert!(schema.rows.iter().any(|row| row[1] == "Orders"));
    let out = atlas
        .execute(
            id,
            DATASET.into(),
            query("SELECT Id FROM Orders ORDER BY Id"),
        )
        .await
        .unwrap();
    assert!(out.results[0].cut);
    assert_eq!(out.results[0].rows.len(), 2);

    let mut plan = query("SELECT * FROM Orders WHERE CustomerId=1");
    plan.plan = PlanMode::Estimated;
    let out = atlas.execute(id, DATASET.into(), plan).await.unwrap();
    assert!(out.error.is_none());
    assert_eq!(out.sqlite_plans.len(), 1);
    for command in [
        format!(
            "ATTACH '{}' AS internal",
            path.path().join("application.db").display()
        ),
        format!("VACUUM INTO '{}'", path.path().join("copy.db").display()),
    ] {
        let out = atlas
            .execute(id, DATASET.into(), query(&command))
            .await
            .unwrap();
        assert!(out.error.is_some());
    }
    assert!(!path.path().join("copy.db").exists());

    atlas
        .execute(id, DATASET.into(), query("DROP TABLE Orders"))
        .await
        .unwrap();
    atlas.reset_offline(DATASET.into()).await.unwrap();
    let out = atlas
        .execute(id, DATASET.into(), query("SELECT COUNT(*) FROM Orders"))
        .await
        .unwrap();
    assert_eq!(out.results[0].rows[0][0], 6);
    assert_eq!(
        Storage::new(path.path()).unwrap().snapshot().unwrap(),
        values
    );
    let mut invalid = BTreeMap::from([("unknown".to_owned(), json!(true))]);
    assert!(storage.save(std::mem::take(&mut invalid), true).is_err());
    assert_eq!(storage.snapshot().unwrap(), values);
}

#[tokio::test]
async fn cancellation_and_timeout_close_the_connection() {
    const SLOW: &str = "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<1000000000) SELECT SUM(i) FROM n";
    let path = tempfile::tempdir().unwrap();
    let atlas = Atlas::new(path.path()).unwrap();
    let id = Uuid::new_v4();
    atlas
        .execute(
            id,
            DATASET.into(),
            query("BEGIN; CREATE TEMP TABLE held(id);"),
        )
        .await
        .unwrap();
    let cancellation = async {
        tokio::time::sleep(Duration::from_millis(100)).await;
        atlas.close(id).await;
    };
    let (result, _) = tokio::join!(atlas.execute(id, DATASET.into(), query(SLOW)), cancellation);
    assert!(matches!(result, Err(Error::Cancelled)));
    let out = atlas
        .execute(id, DATASET.into(), query("SELECT * FROM held"))
        .await
        .unwrap();
    assert!(out.error.is_some());
    let mut request = query(SLOW);
    request.timeout_seconds = Some(1);
    assert!(matches!(
        atlas.execute(id, DATASET.into(), request).await,
        Err(Error::Timeout)
    ));
}