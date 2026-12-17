use std::path::Path;
use std::time::{Duration, Instant};

use rusqlite::fallible_iterator::FallibleIterator;
use rusqlite::hooks::{AuthAction, AuthContext, Authorization};
use rusqlite::types::ValueRef;
use rusqlite::{Batch, Connection};
use tokio_util::sync::CancellationToken;

use crate::{Error, Grid, Output, PlanMode, PlanNode, Query, ResultBudget, binary, integer};

fn seed(dataset: &str) -> Result<&'static str, Error> {
    match dataset {
        "SqlLearning" => Ok(include_str!("../../../resources/datasets/fundamentals.sql")),
        "NovaRetail" => Ok(include_str!("../../../resources/datasets/retail.sql")),
        _ => Err(Error::Invalid),
    }
}

pub(crate) fn fresh(dataset: &str) -> Result<Connection, Error> {
    let db = Connection::open_in_memory()?;
    db.execute_batch(seed(dataset)?)?;
    db.pragma_update(None, "user_version", 1)?;
    Ok(db)
}

pub(crate) fn path(root: &Path, dataset: &str) -> Result<std::path::PathBuf, Error> {
    seed(dataset)?;
    Ok(root.join(format!("{dataset}.db")))
}

pub(crate) fn open(root: &Path, dataset: &str) -> Result<Connection, Error> {
    let mut db = Connection::open(path(root, dataset)?)?;
    db.busy_timeout(Duration::from_secs(2))?;
    db.execute_batch(
        "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF;",
    )?;
    if db.pragma_query_value(None, "user_version", |row| row.get::<_, u32>(0))? == 0 {
        let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
        if tx.pragma_query_value(None, "user_version", |row| row.get::<_, u32>(0))? == 0 {
            tx.execute_batch(seed(dataset)?)?;
            tx.pragma_update(None, "user_version", 1)?;
        }
        tx.commit()?;
    }
    use rusqlite::limits::Limit;
    db.set_limit(Limit::SQLITE_LIMIT_LENGTH, 2 * 1024 * 1024)?;
    db.set_limit(Limit::SQLITE_LIMIT_COLUMN, 256)?;
    db.authorizer(Some(|ctx: AuthContext<'_>| match ctx.action {
        AuthAction::Attach { .. } | AuthAction::Detach { .. } => Authorization::Deny,
        AuthAction::Pragma {
            pragma_name,
            pragma_value,
        } if [
            "data_store_directory",
            "temp_store_directory",
            "trusted_schema",
            "writable_schema",
        ]
        .iter()
        .any(|name| pragma_name.eq_ignore_ascii_case(name))
            || (pragma_name.eq_ignore_ascii_case("user_version") && pragma_value.is_some()) =>
        {
            Authorization::Deny
        }
        _ => Authorization::Allow,
    }));
    Ok(db)
}

pub(crate) const SCHEMA: &str = "
SELECT 'main', m.name, CASE m.type WHEN 'view' THEN 'VIEW' ELSE 'USER_TABLE' END,
       c.name, c.type, f.[table], f.[to], c.pk
FROM sqlite_schema m JOIN pragma_table_info(m.name) c
LEFT JOIN pragma_foreign_key_list(m.name) f ON f.[from]=c.name
WHERE m.type IN ('table','view') AND m.name NOT LIKE 'sqlite_%'
UNION ALL SELECT 'main',tbl_name,'INDEX',name,NULL,NULL,NULL,0 FROM sqlite_schema WHERE type='index'
ORDER BY 2,3";

pub(crate) fn execute(
    db: &Connection,
    query: &Query,
    token: CancellationToken,
    sink: Option<&(dyn Fn(&Grid) + Send + Sync)>,
) -> Output {
    let start = Instant::now();
    let deadline = start + Duration::from_secs(query.timeout_seconds.unwrap_or(30));
    db.progress_handler(
        1_000,
        Some(move || token.is_cancelled() || Instant::now() >= deadline),
    );
    let before = db.total_changes();
    let mut output = Output::default();
    let result = run(db, query, &mut output, sink);
    db.progress_handler(0, None::<fn() -> bool>);
    if let Err(error) = result {
        output.number = error.sqlite_error().map(|code| code.extended_code);
        output.error = Some(error.to_string());
    }
    output.transactions = i32::from(!db.is_autocommit());
    output.affected = db.total_changes() - before;
    output.time = start.elapsed().as_millis() as u64;
    output
}

fn run(
    db: &Connection,
    query: &Query,
    out: &mut Output,
    sink: Option<&(dyn Fn(&Grid) + Send + Sync)>,
) -> rusqlite::Result<()> {
    if query.plan == PlanMode::Estimated {
        let mut stmt = db.prepare(&format!("EXPLAIN QUERY PLAN {}", query.sql))?;
        let rows = stmt.query_map([], |row| {
            Ok(PlanNode {
                id: row.get(0)?,
                parent: row.get(1)?,
                detail: row.get(3)?,
            })
        })?;
        out.sqlite_plans
            .push(rows.take(1_000).collect::<Result<_, _>>()?);
        return Ok(());
    }

    let mut statements = Batch::new(db, &query.sql);
    let mut budget = ResultBudget::new();
    while let Some(mut statement) = statements.next()? {
        let mut grid = Grid {
            cols: statement
                .column_names()
                .into_iter()
                .map(str::to_owned)
                .collect(),
            types: statement
                .columns()
                .iter()
                .map(|col| col.decl_type().unwrap_or("").into())
                .collect(),
            ..Grid::default()
        };
        let count = grid.cols.len();
        let mut rows = statement.query([])?;
        while let Some(row) = rows.next()? {
            if out.results.len() < 32 {
                budget.row(&mut grid, query.limit(), || {
                    (0..count)
                        .map(|i| match row.get_ref_unwrap(i) {
                            ValueRef::Null => serde_json::Value::Null,
                            ValueRef::Integer(n) => integer(n),
                            ValueRef::Real(n) => n.into(),
                            ValueRef::Text(s) => String::from_utf8_lossy(s).into_owned().into(),
                            ValueRef::Blob(b) => binary(b),
                        })
                        .collect()
                });
            }
        }
        if count > 0 && out.results.len() < 32 {
            if let Some(send) = sink {
                send(&grid);
            }
            out.results.push(grid);
        }
    }
    Ok(())
}