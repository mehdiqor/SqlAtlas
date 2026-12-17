use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, Instant};

use rusqlite::Connection;
use serde::Serialize;
use tokio::sync::Mutex;
use tokio_util::sync::CancellationToken;
use uuid::Uuid;

use crate::{
    ConnectionOptions, Error, Grid, Output, PlanMode, Query, ResultSink, sqlite, sqlserver,
};

enum Database {
    Offline(Connection),
    Server(Box<sqlserver::Server>),
}

struct Session {
    dataset: String,
    token: CancellationToken,
    connection: Mutex<Option<Database>>,
    last_used: std::sync::Mutex<Instant>,
}

type Sessions = HashMap<Uuid, Arc<Session>>;

pub struct Atlas {
    learning: PathBuf,
    state: Mutex<(Sessions, Option<ConnectionOptions>)>,
}

#[derive(Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum DatabaseEngine {
    Sqlite,
    SqlServer,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Capabilities {
    pub actual_plan: bool,
    pub estimated_plan: bool,
    pub statistics: bool,
    pub activity: bool,
    pub reset: bool,
    pub transactions: bool,
    pub multi_session: bool,
    pub cancellation: bool,
}

#[derive(Serialize)]
pub struct Mode {
    pub engine: DatabaseEngine,
    pub training: bool,
    pub databases: Vec<&'static str>,
    pub capabilities: Capabilities,
}

impl Atlas {
    pub fn new(root: &Path) -> Result<Self, Error> {
        let learning = root.join("learning");
        std::fs::create_dir_all(&learning).map_err(|_| Error::Storage)?;
        Ok(Self {
            learning,
            state: Mutex::new((HashMap::new(), None)),
        })
    }

    pub async fn configure(&self, options: Option<ConnectionOptions>) -> Mode {
        let mut state = self.state.lock().await;
        for session in state.0.values() {
            session.token.cancel();
        }
        for (_, session) in state.0.drain() {
            session.connection.lock().await.take();
        }
        state.1 = options;
        Self::describe(state.1.as_ref())
    }

    fn describe(options: Option<&ConnectionOptions>) -> Mode {
        let training = options.is_some_and(|options| options.training);
        let engine = if options.is_some() {
            DatabaseEngine::SqlServer
        } else {
            DatabaseEngine::Sqlite
        };
        let server = engine == DatabaseEngine::SqlServer;
        let databases = match (engine, training) {
            (DatabaseEngine::SqlServer, true) => vec![
                "NovaRetail",
                "SqlLearning",
                "PerformanceLab",
                "ConcurrencyLab",
                "ArchitectureLab",
            ],
            (DatabaseEngine::SqlServer, false) => vec!["External"],
            (DatabaseEngine::Sqlite, _) => vec!["NovaRetail", "SqlLearning"],
        };
        Mode {
            engine,
            training,
            databases,
            capabilities: Capabilities {
                actual_plan: server,
                estimated_plan: true,
                statistics: server,
                activity: server,
                reset: !server,
                transactions: true,
                multi_session: true,
                cancellation: true,
            },
        }
    }

    pub async fn mode(&self) -> Mode {
        Self::describe(self.state.lock().await.1.as_ref())
    }

    pub async fn execute(&self, id: Uuid, dataset: String, query: Query) -> Result<Output, Error> {
        self.execute_streaming(id, dataset, query, None).await
    }

    pub async fn execute_streaming(
        &self,
        id: Uuid,
        dataset: String,
        query: Query,
        sink: Option<ResultSink>,
    ) -> Result<Output, Error> {
        query.validate()?;
        let (session, options) = {
            let mut state = self.state.lock().await;
            let mode = Self::describe(state.1.as_ref());
            if !mode.databases.contains(&dataset.as_str())
                || (query.plan == PlanMode::Actual && !mode.capabilities.actual_plan)
                || (query.statistics && !mode.capabilities.statistics)
            {
                return Err(Error::Invalid);
            }
            if state.0.len() >= 64 && !state.0.contains_key(&id) {
                return Err(Error::Busy);
            }
            let session = state
                .0
                .entry(id)
                .or_insert_with(|| {
                    Arc::new(Session {
                        dataset: dataset.clone(),
                        token: CancellationToken::new(),
                        connection: Mutex::new(None),
                        last_used: std::sync::Mutex::new(Instant::now()),
                    })
                })
                .clone();
            (session, state.1.clone())
        };
        if session.dataset != dataset {
            return Err(Error::Invalid);
        }
        let mut connection = session.connection.try_lock().map_err(|_| Error::Busy)?;
        if session.token.is_cancelled() {
            return Err(Error::Cancelled);
        }
        let started = Instant::now();
        let result = if let Some(options) = options {
            let operation = async {
                if connection.is_none() {
                    *connection =
                        Some(Database::Server(Box::new(options.connect(&dataset).await?)));
                }
                let Some(Database::Server(client)) = connection.as_mut() else {
                    return Err(Error::Invalid);
                };
                sqlserver::execute(client, &query, sink.as_deref()).await
            };
            tokio::select! {
                biased;
                _ = session.token.cancelled() => Err(Error::Cancelled),
                result = tokio::time::timeout(Duration::from_secs(query.timeout_seconds.unwrap_or(30)), operation) =>
                    result.map_err(|_| Error::Timeout).and_then(|output| output),
            }
        } else {
            let previous = connection.take();
            let root = self.learning.clone();
            let token = session.token.clone();
            let timeout = Duration::from_secs(query.timeout_seconds.unwrap_or(30));
            let (db, out) = tokio::task::spawn_blocking(move || {
                let db = match previous {
                    Some(Database::Offline(db)) => db,
                    _ => sqlite::open(&root, &dataset)?,
                };
                let out = sqlite::execute(&db, &query, token, sink.as_deref());
                Ok::<_, Error>((db, out))
            })
            .await
            .map_err(|_| Error::Database)??;
            *connection = Some(Database::Offline(db));
            if session.token.is_cancelled() {
                Err(Error::Cancelled)
            } else if out.number == Some(rusqlite::ffi::SQLITE_INTERRUPT)
                && started.elapsed() >= timeout
            {
                Err(Error::Timeout)
            } else {
                Ok(out)
            }
        };
        if result.is_err() {
            connection.take();
        }
        if let Ok(mut last) = session.last_used.lock() {
            *last = Instant::now();
        }
        tracing::info!(operation = "execute", session = %id, duration_ms = started.elapsed().as_millis() as u64, ok = result.is_ok());
        result
    }

    pub async fn close(&self, id: Uuid) {
        let session = {
            let mut state = self.state.lock().await;
            let session = state.0.remove(&id);
            if let Some(session) = &session {
                session.token.cancel();
            }
            session
        };
        if let Some(session) = session {
            session.connection.lock().await.take();
        }
    }

    pub async fn reap_idle(&self) {
        let mut state = self.state.lock().await;
        state.0.retain(|_, session| {
            let Ok(mut connection) = session.connection.try_lock() else {
                return true;
            };
            let Ok(last) = session.last_used.lock() else {
                return true;
            };
            if last.elapsed() < Duration::from_secs(20 * 60) {
                return true;
            }
            session.token.cancel();
            connection.take();
            false
        });
    }

    pub async fn schema(&self, dataset: String) -> Result<Grid, Error> {
        let sql = if self.mode().await.engine == DatabaseEngine::Sqlite {
            sqlite::SCHEMA
        } else {
            sqlserver::SCHEMA
        };
        self.inspect(dataset, sql).await
    }

    pub async fn activity(&self, dataset: String) -> Result<Grid, Error> {
        if self.mode().await.engine != DatabaseEngine::SqlServer {
            return Err(Error::Invalid);
        }
        self.inspect(dataset, sqlserver::ACTIVITY).await
    }

    async fn inspect(&self, dataset: String, sql: &str) -> Result<Grid, Error> {
        let id = Uuid::new_v4();
        let result = self
            .execute(
                id,
                dataset,
                Query {
                    sql: sql.into(),
                    plan: PlanMode::Off,
                    statistics: false,
                    timeout_seconds: Some(8),
                    row_limit: Some(2_000),
                },
            )
            .await;
        self.close(id).await;
        let outcome = result?;
        if outcome.error.is_some() {
            return Err(Error::Database);
        }
        Ok(outcome.results.into_iter().next().unwrap_or_default())
    }

    pub async fn reset_offline(&self, dataset: String) -> Result<(), Error> {
        let path = sqlite::path(&self.learning, &dataset)?;
        let mut state = self.state.lock().await;
        if state.1.is_some() {
            return Err(Error::Invalid);
        }
        for session in state
            .0
            .values()
            .filter(|session| session.dataset == dataset)
        {
            session.token.cancel();
            session.connection.lock().await.take();
        }
        state.0.retain(|_, session| session.dataset != dataset);
        tokio::task::spawn_blocking(move || {
            // Keep the database path and replace its contents through SQLite's backup API.
            let fresh = sqlite::fresh(&dataset)?;
            let mut target = Connection::open(path)?;
            let backup = rusqlite::backup::Backup::new(&fresh, &mut target)?;
            backup.run_to_completion(64, Duration::from_millis(10), None)?;
            Ok::<_, Error>(())
        })
        .await
        .map_err(|_| Error::Storage)?
    }
}