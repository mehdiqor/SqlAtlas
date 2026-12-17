use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use connection_string::AdoNetString;
use futures_util::TryStreamExt;
use serde_json::Value;
use tiberius::{
    Client, ColumnData, Config, EncryptionLevel, QueryItem, Row, error::Error as SqlError,
};
use tokio::net::TcpStream;
use tokio_util::compat::{Compat, TokioAsyncWriteCompatExt};
use tracing::instrument::WithSubscriber;
use tracing_subscriber::{Layer, layer::SubscriberExt};

use crate::{Error, Grid, Output, PlanMode, Query, ResultBudget, batches, binary, integer};

pub(crate) type Server = Client<Compat<TcpStream>>;
pub(crate) const SCHEMA: &str = include_str!("../../../resources/sql/Explorer.sql");
pub(crate) const ACTIVITY: &str = include_str!("../../../resources/sql/Activity.sql");

#[derive(Clone)]
pub struct ConnectionOptions {
    config: Config,
    timeout: Duration,
    pub training: bool,
}

impl ConnectionOptions {
    pub fn parse(input: &str, seconds: u64, training: bool) -> Result<Self, Error> {
        if input.len() > 4096 || !(1..=60).contains(&seconds) {
            return Err(Error::Invalid);
        }
        let fields: AdoNetString = input.parse().map_err(|_| Error::Invalid)?;
        const KEYS: &[&str] = &[
            "server",
            "data source",
            "database",
            "initial catalog",
            "uid",
            "user id",
            "username",
            "user",
            "password",
            "pwd",
            "encrypt",
            "trustservercertificate",
        ];
        if fields.keys().any(|key| !KEYS.contains(&key.as_str())) {
            return Err(Error::ConnectionOption);
        }
        let find = |names: &[&str]| names.iter().find_map(|name| fields.get(*name));
        let host = find(&["server", "data source"]).ok_or(Error::Invalid)?;
        let user = find(&["uid", "user id", "username", "user"]).ok_or(Error::Invalid)?;
        let password = find(&["password", "pwd"]).ok_or(Error::Invalid)?;
        if host.is_empty() || host.contains('\\') || user.is_empty() || password.is_empty() {
            return Err(Error::ConnectionOption);
        }
        let mut config = Config::from_ado_string(input).map_err(|_| Error::ConnectionOption)?;
        if !fields.contains_key("encrypt") {
            config.encryption(EncryptionLevel::Required);
        }
        config.application_name("SqlAtlas");
        Ok(Self {
            config,
            timeout: Duration::from_secs(seconds),
            training,
        })
    }

    pub(crate) async fn connect(&self, dataset: &str) -> Result<Server, Error> {
        let mut config = self.config.clone();
        if self.training {
            if ![
                "NovaRetail",
                "SqlLearning",
                "PerformanceLab",
                "ConcurrencyLab",
                "ArchitectureLab",
            ]
            .contains(&dataset)
            {
                return Err(Error::Invalid);
            }
            config.database(dataset);
        }
        tokio::time::timeout(self.timeout, async {
            let tcp = TcpStream::connect(config.get_addr())
                .await
                .map_err(|_| Error::Connection)?;
            tcp.set_nodelay(true).map_err(|_| Error::Connection)?;
            Client::connect(config, tcp.compat_write())
                .await
                .map_err(|_| Error::Connection)
        })
        .await
        .map_err(|_| Error::Timeout)?
    }

    pub async fn test(&self) -> Result<String, Error> {
        let mut direct = self.clone();
        direct.training = false;
        tokio::time::timeout(self.timeout, async {
            let mut client = direct.connect("").await?;
            let result = client
                .simple_query("SELECT CAST(SERVERPROPERTY('ProductVersion') AS nvarchar(128))")
                .await
                .map_err(|_| Error::Connection)?
                .into_row()
                .await
                .map_err(|_| Error::Connection)?;
            Ok(result
                .and_then(|row| row.get::<&str, _>(0).map(str::to_owned))
                .unwrap_or_default())
        })
        .await
        .map_err(|_| Error::Timeout)?
    }
}

pub(crate) async fn execute(
    client: &mut Server,
    query: &Query,
    sink: Option<&(dyn Fn(&Grid) + Send + Sync)>,
) -> Result<Output, Error> {
    let start = Instant::now();
    let mut out = Output::default();
    let mut budget = ResultBudget::new();
    let mut options = Vec::new();
    if query.plan == PlanMode::Actual {
        options.push(("SET STATISTICS XML ON", "SET STATISTICS XML OFF"));
    }
    if query.statistics && query.plan != PlanMode::Estimated {
        options.push(("SET STATISTICS IO, TIME ON", "SET STATISTICS IO, TIME OFF"));
    }
    if query.plan == PlanMode::Estimated {
        options.push(("SET SHOWPLAN_XML ON", "SET SHOWPLAN_XML OFF"));
    }
    let script = batches::split(&query.sql)?;
    let mut enabled = Vec::new();
    for (on, off) in options {
        match control(client, on).await {
            Ok(()) => enabled.push(off),
            Err(error) => {
                set_error(&mut out, error, 0)?;
                break;
            }
        }
    }
    if out.error.is_none() {
        for (sql, offset) in script {
            if let Err(error) =
                collect(client, sql, query.limit(), &mut out, &mut budget, sink).await
            {
                set_error(&mut out, error, offset)?;
                break;
            }
        }
    }
    for off in enabled.into_iter().rev() {
        control(client, off).await.map_err(|_| Error::Connection)?;
    }
    let row = client
        .simple_query("SELECT CONVERT(int,@@SPID), @@TRANCOUNT")
        .await
        .map_err(|_| Error::Connection)?
        .into_row()
        .await
        .map_err(|_| Error::Connection)?;
    if let Some(row) = row {
        out.spid = row.get(0);
        out.transactions = row.get(1).unwrap_or_default();
    }
    out.time = start.elapsed().as_millis() as u64;
    Ok(out)
}

async fn control(client: &mut Server, sql: &str) -> Result<(), SqlError> {
    client.simple_query(sql).await?.into_results().await?;
    Ok(())
}

fn set_error(out: &mut Output, error: SqlError, offset: usize) -> Result<(), Error> {
    let SqlError::Server(error) = error else {
        return Err(Error::Connection);
    };
    out.error = Some(error.message().to_owned());
    out.number = i32::try_from(error.code()).ok();
    out.line = Some(offset + error.line() as usize);
    Ok(())
}

// Tiberius exposes info tokens through tracing instead of QueryStream.
// Scope the subscriber to this future so server messages never reach application logs.
#[derive(Clone, Default)]
struct Diagnostics(Arc<Mutex<(Vec<String>, u64, bool)>>);

impl<S: tracing::Subscriber> Layer<S> for Diagnostics {
    fn on_event(&self, event: &tracing::Event<'_>, _: tracing_subscriber::layer::Context<'_, S>) {
        use tracing::Level;
        let meta = event.metadata();
        if !meta.target().starts_with("tiberius::tds::stream::token") {
            return;
        }
        #[derive(Default)]
        struct Message(String);
        impl tracing::field::Visit for Message {
            fn record_debug(&mut self, field: &tracing::field::Field, value: &dyn std::fmt::Debug) {
                if field.name() == "message" {
                    self.0 = format!("{value:?}");
                }
            }
        }
        let Ok(mut state) = self.0.lock() else { return };
        if meta.fields().field("meta").is_some() {
            state.2 = true;
            return;
        }
        let mut message = Message::default();
        event.record(&mut message);
        if *meta.level() == Level::INFO && !message.0.is_empty() && state.0.len() < 128 {
            message.0.truncate(message.0.floor_char_boundary(2048));
            state.0.push(message.0);
        } else if message.0.starts_with("Done with status") {
            let reports_count = message
                .0
                .split_once(" (")
                .is_some_and(|(flags, _)| flags.contains("Count"));
            if reports_count && !state.2 {
                let rows = message
                    .0
                    .split(" (")
                    .nth(1)
                    .and_then(|text| text.split_whitespace().next())
                    .and_then(|count| count.parse::<u64>().ok())
                    .unwrap_or_default();
                state.1 = state.1.saturating_add(rows);
            }
            state.2 = false;
        }
    }
}

async fn collect(
    client: &mut Server,
    sql: &str,
    limit: usize,
    out: &mut Output,
    budget: &mut ResultBudget,
    sink: Option<&(dyn Fn(&Grid) + Send + Sync)>,
) -> Result<(), SqlError> {
    let diagnostics = Diagnostics::default();
    let result = async {
        let mut grid = None;
        let mut plan = false;
        let mut stream = client.simple_query(sql).await?;
        while let Some(item) = stream.try_next().await? {
            match item {
                QueryItem::Metadata(meta) => {
                    if let Some(grid) = grid.take() {
                        if let Some(send) = sink {
                            send(&grid);
                        }
                        out.results.push(grid);
                    }
                    let cols = meta.columns();
                    plan = cols.len() == 1
                        && cols[0]
                            .name()
                            .starts_with("Microsoft SQL Server 2005 XML Showplan");
                    if !plan && out.results.len() < 32 {
                        grid = Some(Grid {
                            cols: cols.iter().map(|col| col.name().into()).collect(),
                            types: cols
                                .iter()
                                .map(|col| format!("{:?}", col.column_type()))
                                .collect(),
                            ..Grid::default()
                        });
                    }
                }
                QueryItem::Row(row) if plan => {
                    let xml = row
                        .try_get::<&tiberius::xml::XmlData, _>(0)
                        .ok()
                        .flatten()
                        .map(AsRef::as_ref)
                        .or_else(|| row.try_get::<&str, _>(0).ok().flatten());
                    if let Some(xml) = xml
                        && budget.take(xml.len())
                        && showplan(xml)
                    {
                        out.plans.push(xml.to_owned());
                    }
                }
                QueryItem::Row(row) => {
                    if let Some(grid) = grid.as_mut() {
                        budget.row(grid, limit, || {
                            row.cells()
                                .enumerate()
                                .map(|(index, (_, value))| cell(&row, index, value))
                                .collect()
                        });
                    }
                }
            }
        }
        if let Some(grid) = grid {
            if let Some(send) = sink {
                send(&grid);
            }
            out.results.push(grid);
        }
        Ok(())
    }
    .with_subscriber(tracing_subscriber::registry().with(diagnostics.clone()))
    .await;
    if let Ok(mut state) = diagnostics.0.lock() {
        out.affected = out.affected.saturating_add(state.1);
        let room = 128usize.saturating_sub(out.messages.len());
        let count = room.min(state.0.len());
        out.messages.extend(state.0.drain(..count));
    }
    result
}

fn showplan(xml: &str) -> bool {
    use quick_xml::{Reader, events::Event};
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event() {
            Ok(Event::Start(node)) => return node.local_name().as_ref() == b"ShowPlanXML",
            Ok(Event::Text(_) | Event::Decl(_) | Event::Comment(_)) => {}
            _ => return false,
        }
    }
}

fn cell(row: &Row, index: usize, data: &ColumnData<'_>) -> Value {
    use ColumnData::*;
    fn optional<T: Copy + Into<Value>>(value: &Option<T>) -> Value {
        value.map(Into::into).unwrap_or(Value::Null)
    }
    fn formatted<T: std::fmt::Display>(value: Option<T>) -> Value {
        value
            .map(|item| item.to_string().into())
            .unwrap_or(Value::Null)
    }
    match data {
        U8(value) => optional(value),
        I16(value) => optional(value),
        I32(value) => optional(value),
        I64(value) => value.map(integer).unwrap_or(Value::Null),
        F32(value) => optional(value),
        F64(value) => optional(value),
        Bit(value) => optional(value),
        String(value) => formatted(value.as_deref()),
        Guid(value) => formatted(*value),
        Binary(value) => value.as_deref().map(binary).unwrap_or(Value::Null),
        Numeric(value) => value
            .map(|item| decimal(item.value(), item.scale()).into())
            .unwrap_or(Value::Null),
        Xml(value) => formatted(value.as_deref()),
        Date(_) => formatted(row.get::<chrono::NaiveDate, _>(index)),
        Time(_) => formatted(row.get::<chrono::NaiveTime, _>(index)),
        DateTime(_) | SmallDateTime(_) | DateTime2(_) => {
            formatted(row.get::<chrono::NaiveDateTime, _>(index))
        }
        DateTimeOffset(_) => formatted(row.get::<chrono::DateTime<chrono::FixedOffset>, _>(index)),
    }
}

fn decimal(value: i128, scale: u8) -> String {
    if scale == 0 {
        return value.to_string();
    }
    let digits = format!(
        "{:0width$}",
        value.unsigned_abs(),
        width = usize::from(scale) + 1
    );
    let at = digits.len() - usize::from(scale);
    let sign = if value < 0 { "-" } else { "" };
    format!("{sign}{}.{}", &digits[..at], &digits[at..])
}