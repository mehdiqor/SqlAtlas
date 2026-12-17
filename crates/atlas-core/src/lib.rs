mod batches;
mod sqlite;
mod sqlserver;
pub mod storage;

use serde::{Deserialize, Serialize};
use serde_json::Value;

pub use sessions::{Atlas, Capabilities, DatabaseEngine, Mode};
pub use sqlserver::ConnectionOptions;
mod sessions;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("invalid_request")]
    Invalid,
    #[error("session_busy")]
    Busy,
    #[error("connection_failed")]
    Connection,
    #[error("unsupported_connection_option")]
    ConnectionOption,
    #[error("query_cancelled")]
    Cancelled,
    #[error("query_timeout")]
    Timeout,
    #[error("storage_failed")]
    Storage,
    #[error("database_failed")]
    Database,
}

impl From<rusqlite::Error> for Error {
    fn from(_: rusqlite::Error) -> Self {
        Self::Storage
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum PlanMode {
    #[default]
    Off,
    Actual,
    Estimated,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Query {
    pub sql: String,
    #[serde(default)]
    pub plan: PlanMode,
    #[serde(default)]
    pub statistics: bool,
    #[serde(default)]
    pub timeout_seconds: Option<u64>,
    #[serde(default)]
    pub row_limit: Option<usize>,
}

impl Query {
    fn validate(&self) -> Result<(), Error> {
        if self.sql.trim().is_empty()
            || self.sql.len() > 262_144
            || self
                .timeout_seconds
                .is_some_and(|n| !(1..=300).contains(&n))
            || self.row_limit.is_some_and(|n| !(1..=2_000).contains(&n))
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }

    fn limit(&self) -> usize {
        self.row_limit.unwrap_or(500)
    }
}

#[derive(Clone, Default, Debug, Serialize)]
pub struct Grid {
    pub cols: Vec<String>,
    pub types: Vec<String>,
    pub rows: Vec<Vec<Value>>,
    pub cut: bool,
}

pub type ResultSink = std::sync::Arc<dyn Fn(&Grid) + Send + Sync>;

#[derive(Default, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Output {
    pub spid: Option<i32>,
    pub transactions: i32,
    pub time: u64,
    pub affected: u64,
    pub messages: Vec<String>,
    pub plans: Vec<String>,
    pub sqlite_plans: Vec<Vec<PlanNode>>,
    pub results: Vec<Grid>,
    pub error: Option<String>,
    pub number: Option<i32>,
    pub line: Option<usize>,
}

#[derive(Debug, Serialize)]
pub struct PlanNode {
    id: i64,
    parent: i64,
    detail: String,
}

struct ResultBudget(usize);

impl ResultBudget {
    fn new() -> Self {
        Self(8 * 1024 * 1024)
    }

    fn take(&mut self, bytes: usize) -> bool {
        match self.0.checked_sub(bytes) {
            Some(left) => {
                self.0 = left;
                true
            }
            None => {
                self.0 = 0;
                false
            }
        }
    }

    fn row(&mut self, grid: &mut Grid, limit: usize, row: impl FnOnce() -> Vec<Value>) {
        if grid.rows.len() >= limit || self.0 == 0 {
            grid.cut = true;
            return;
        }
        let row = row();
        let size = row.iter().map(|value| value.to_string().len() + 1).sum();
        if self.take(size) {
            grid.rows.push(row);
        } else {
            grid.cut = true;
        }
    }
}

fn binary(bytes: &[u8]) -> Value {
    use std::fmt::Write;
    let mut display = String::with_capacity(bytes.len() * 2 + 2);
    display.push_str("0x");
    for byte in bytes {
        let _ = write!(display, "{byte:02X}");
    }
    Value::String(display)
}

fn integer(value: i64) -> Value {
    if (-9_007_199_254_740_991..=9_007_199_254_740_991).contains(&value) {
        value.into()
    } else {
        value.to_string().into()
    }
}

pub mod lab;