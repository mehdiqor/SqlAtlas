use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::Error;

const KEYS: &[&str] = &[
    "sql-course-v1",
    "atlas.language",
    "atlas.tabs.v1",
    "atlas.recent.v1",
    "atlas.preferences",
];

#[derive(Clone)]
pub struct Storage(PathBuf);

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub timeout_seconds: u64,
    pub training: bool,
}

impl Storage {
    pub fn new(root: &Path) -> Result<Self, Error> {
        let storage = Self(root.join("application.db"));
        let mut db = storage.connect()?;
        let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
        if tx.pragma_query_value(None, "user_version", |row| row.get::<_, u32>(0))? == 0 {
            tx.execute_batch("CREATE TABLE state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
                CREATE TABLE profiles (id TEXT PRIMARY KEY, name TEXT NOT NULL, timeout INTEGER NOT NULL, training INTEGER NOT NULL);
                PRAGMA user_version=1;")?;
        }
        tx.commit()?;
        Ok(storage)
    }

    fn connect(&self) -> Result<Connection, Error> {
        let db = Connection::open(&self.0)?;
        db.busy_timeout(std::time::Duration::from_secs(2))?;
        Ok(db)
    }

    pub fn snapshot(&self) -> Result<BTreeMap<String, Value>, Error> {
        let db = self.connect()?;
        let mut stmt = db.prepare("SELECT key,value FROM state")?;
        let rows = stmt.query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;
        rows.map(|row| {
            let (key, value) = row?;
            Ok((
                key,
                serde_json::from_str(&value).map_err(|_| Error::Storage)?,
            ))
        })
        .collect()
    }

    pub fn save(&self, values: BTreeMap<String, Value>, replace: bool) -> Result<(), Error> {
        let mut db = self.connect()?;
        let tx = db.transaction()?;
        if replace {
            tx.execute("DELETE FROM state", [])?;
        }
        for (key, value) in values {
            if !KEYS.contains(&key.as_str()) {
                return Err(Error::Invalid);
            }
            let value = value.to_string();
            if value.len() > 5 * 1024 * 1024 {
                return Err(Error::Invalid);
            }
            tx.execute(
                "INSERT INTO state VALUES (?1,?2)
                ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                params![key, value],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn profiles(&self) -> Result<Vec<Profile>, Error> {
        let db = self.connect()?;
        let mut stmt =
            db.prepare("SELECT id,name,timeout,training FROM profiles ORDER BY name,id")?;
        Ok(stmt
            .query_map([], |row| {
                Ok(Profile {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    timeout_seconds: row.get(2)?,
                    training: row.get(3)?,
                })
            })?
            .collect::<Result<_, _>>()?)
    }

    pub fn save_profile(&self, profile: &Profile) -> Result<(), Error> {
        self.connect()?.execute("INSERT INTO profiles VALUES (?1,?2,?3,?4)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name,timeout=excluded.timeout,training=excluded.training",
            params![profile.id, profile.name, profile.timeout_seconds, profile.training])?;
        Ok(())
    }

    pub fn delete_profile(&self, id: &str) -> Result<(), Error> {
        self.connect()?
            .execute("DELETE FROM profiles WHERE id=?1", [id])?;
        Ok(())
    }
}