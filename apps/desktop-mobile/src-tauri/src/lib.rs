use std::collections::BTreeMap;
use std::path::PathBuf;

use atlas_core::storage::{Profile, Storage};
use atlas_core::{Atlas, ConnectionOptions, Error, Grid, Mode, Output, Query, ResultSink};
use serde::Serialize;
use serde_json::Value;
use tauri::{Manager, State};
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;
use uuid::Uuid;

type Snapshot = BTreeMap<String, Value>;

struct AppState {
    atlas: Atlas,
    storage: Storage,
    credentials: tokio::sync::Mutex<()>,
    _instance: std::fs::File,
}

#[derive(Serialize)]
struct CommandError {
    key: String,
}

impl From<Error> for CommandError {
    fn from(value: Error) -> Self {
        Self {
            key: value.to_string(),
        }
    }
}

type Reply<T> = Result<T, CommandError>;

async fn blocking<T: Send + 'static>(
    operation: impl FnOnce() -> Result<T, Error> + Send + 'static,
) -> Reply<T> {
    Ok(tokio::task::spawn_blocking(operation)
        .await
        .map_err(|_| Error::Storage)??)
}

#[tauri::command]
async fn execute_query(
    state: State<'_, AppState>,
    session: Uuid,
    dataset: String,
    query: Query,
    result_channel: tauri::ipc::Channel<Grid>,
) -> Reply<Output> {
    let sink: ResultSink = std::sync::Arc::new(move |grid| {
        let _ = result_channel.send(grid.clone());
    });
    Ok(state
        .atlas
        .execute_streaming(session, dataset, query, Some(sink))
        .await?)
}

#[tauri::command]
async fn close_session(state: State<'_, AppState>, session: Uuid) -> Reply<()> {
    state.atlas.close(session).await;
    Ok(())
}

#[tauri::command]
async fn cancel_query(state: State<'_, AppState>, session: Uuid) -> Reply<()> {
    state.atlas.close(session).await;
    Ok(())
}

#[tauri::command]
async fn get_database_schema(state: State<'_, AppState>, dataset: String) -> Reply<Grid> {
    Ok(state.atlas.schema(dataset).await?)
}

#[tauri::command]
async fn get_session_activity(state: State<'_, AppState>, dataset: String) -> Reply<Grid> {
    Ok(state.atlas.activity(dataset).await?)
}

#[tauri::command]
async fn reset_learning_database(
    state: State<'_, AppState>,
    dataset: String,
    confirmed: bool,
) -> Reply<()> {
    if !confirmed {
        return Err(Error::Invalid.into());
    }
    Ok(state.atlas.reset_offline(dataset).await?)
}

#[tauri::command]
async fn load_learning_data(state: State<'_, AppState>) -> Reply<Snapshot> {
    let store = state.storage.clone();
    blocking(move || store.snapshot()).await
}

#[tauri::command]
async fn save_learning_data(state: State<'_, AppState>, values: Snapshot) -> Reply<()> {
    let store = state.storage.clone();
    blocking(move || store.save(values, false)).await
}

#[tauri::command]
async fn get_mode(state: State<'_, AppState>) -> Reply<Mode> {
    Ok(state.atlas.mode().await)
}

#[tauri::command]
async fn test_connection(connection: String, timeout_seconds: u64) -> Reply<String> {
    if cfg!(mobile) {
        return Err(Error::ConnectionOption.into());
    }
    let options = ConnectionOptions::parse(&connection, timeout_seconds, false)?;
    Ok(options.test().await?)
}

#[tauri::command]
async fn connect_sql_server(
    state: State<'_, AppState>,
    connection: String,
    timeout_seconds: u64,
    training: bool,
) -> Reply<Mode> {
    if cfg!(mobile) {
        return Err(Error::ConnectionOption.into());
    }
    let options = ConnectionOptions::parse(&connection, timeout_seconds, training)?;
    options.test().await?;
    Ok(state.atlas.configure(Some(options)).await)
}

#[tauri::command]
async fn use_offline_mode(state: State<'_, AppState>) -> Reply<Mode> {
    Ok(state.atlas.configure(None).await)
}

#[tauri::command]
async fn list_connections(state: State<'_, AppState>) -> Reply<Vec<Profile>> {
    let store = state.storage.clone();
    blocking(move || store.profiles()).await
}

#[cfg(desktop)]
fn entry(id: &str) -> Result<keyring::Entry, Error> {
    Uuid::parse_str(id).map_err(|_| Error::Invalid)?;
    keyring::Entry::new("com.mehdiqor.sqlatlas", id).map_err(|_| Error::Storage)
}

#[tauri::command]
async fn save_connection(
    state: State<'_, AppState>,
    profile: Profile,
    connection: String,
) -> Reply<()> {
    let _guard = state.credentials.lock().await;
    let store = state.storage.clone();
    blocking(move || save_profile(store, profile, connection)).await
}

#[cfg(desktop)]
fn save_profile(store: Storage, profile: Profile, connection: String) -> Result<(), Error> {
    if profile.name.trim().is_empty() || profile.name.len() > 200 {
        return Err(Error::Invalid);
    }
    let entry = entry(&profile.id)?;
    let previous = match entry.get_password() {
        Ok(value) => Some(value),
        Err(keyring::Error::NoEntry) => None,
        Err(_) => return Err(Error::Storage),
    };
    entry
        .set_password(&connection)
        .map_err(|_| Error::Storage)?;
    if let Err(error) = store.save_profile(&profile) {
        match previous {
            Some(password) => {
                let _ = entry.set_password(&password);
            }
            None => {
                let _ = entry.delete_credential();
            }
        }
        return Err(error);
    }
    Ok(())
}

#[cfg(mobile)]
fn save_profile(_: Storage, _: Profile, _: String) -> Result<(), Error> {
    Err(Error::ConnectionOption)
}

#[cfg(desktop)]
fn load_profile(store: Storage, id: &str) -> Result<ConnectionOptions, Error> {
    let profile = store
        .profiles()?
        .into_iter()
        .find(|item| item.id == id)
        .ok_or(Error::Invalid)?;
    let connection = entry(id)?.get_password().map_err(|_| Error::Storage)?;
    ConnectionOptions::parse(&connection, profile.timeout_seconds, profile.training)
}

#[cfg(mobile)]
fn load_profile(_: Storage, _: &str) -> Result<ConnectionOptions, Error> {
    Err(Error::ConnectionOption)
}

#[tauri::command]
async fn select_connection(state: State<'_, AppState>, id: String) -> Reply<Mode> {
    let _guard = state.credentials.lock().await;
    let store = state.storage.clone();
    let options = blocking(move || load_profile(store, &id)).await?;
    options.test().await?;
    Ok(state.atlas.configure(Some(options)).await)
}

#[tauri::command]
async fn delete_connection(state: State<'_, AppState>, id: String) -> Reply<()> {
    let _guard = state.credentials.lock().await;
    let store = state.storage.clone();
    blocking(move || delete_profile(store, &id)).await
}

#[cfg(desktop)]
fn delete_profile(store: Storage, id: &str) -> Result<(), Error> {
    match entry(id)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => store.delete_profile(id),
        Err(_) => Err(Error::Storage),
    }
}

#[cfg(mobile)]
fn delete_profile(_: Storage, _: &str) -> Result<(), Error> {
    Err(Error::ConnectionOption)
}

#[tauri::command]
async fn export_lab_environment(app: tauri::AppHandle) -> Reply<Option<PathBuf>> {
    export_lab(app).await
}

#[cfg(desktop)]
async fn export_lab(app: tauri::AppHandle) -> Reply<Option<PathBuf>> {
    let (send, receive) = tokio::sync::oneshot::channel();
    app.dialog().file().pick_folder(move |path| {
        let _ = send.send(path);
    });
    let Some(path) = receive.await.map_err(|_| Error::Storage)? else {
        return Ok(None);
    };
    let parent = path.into_path().map_err(|_| Error::Storage)?;
    blocking(move || atlas_core::lab::export(&parent).map(Some)).await
}

#[cfg(mobile)]
async fn export_lab(_: tauri::AppHandle) -> Reply<Option<PathBuf>> {
    Err(Error::ConnectionOption.into())
}

#[tauri::command]
async fn check_for_updates(app: tauri::AppHandle, install: bool) -> Reply<Option<String>> {
    check_update(app, install).await
}

#[cfg(desktop)]
async fn check_update(app: tauri::AppHandle, install: bool) -> Reply<Option<String>> {
    use tauri_plugin_updater::UpdaterExt;
    if !signed_updates_available() {
        return Err(Error::ConnectionOption.into());
    }
    let update = app
        .updater()
        .map_err(|_| Error::Connection)?
        .check()
        .await
        .map_err(|_| Error::Connection)?;
    let Some(update) = update else {
        return Ok(None);
    };
    if install {
        update
            .download_and_install(|_, _| {}, || {})
            .await
            .map_err(|_| Error::Connection)?;
    }
    Ok(Some(update.version))
}

#[cfg(mobile)]
async fn check_update(_: tauri::AppHandle, _: bool) -> Reply<Option<String>> {
    Err(Error::ConnectionOption.into())
}

#[tauri::command]
fn signed_updates_available() -> bool {
    cfg!(desktop) && option_env!("SQL_ATLAS_SIGNED_UPDATES").is_some()
}

#[tauri::command]
async fn export_learning_data(app: tauri::AppHandle, state: State<'_, AppState>) -> Reply<bool> {
    export_snapshot(app, state.storage.clone()).await
}

#[cfg(desktop)]
async fn export_snapshot(app: tauri::AppHandle, storage: Storage) -> Reply<bool> {
    let (send, receive) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .set_file_name("sql-atlas-learning.json")
        .add_filter("JSON", &["json"])
        .save_file(move |path| {
            let _ = send.send(path);
        });
    let Some(path) = receive.await.map_err(|_| Error::Storage)? else {
        return Ok(false);
    };
    let path = path.into_path().map_err(|_| Error::Storage)?;
    blocking(move || {
        let data = serde_json::to_vec_pretty(&storage.snapshot()?).map_err(|_| Error::Storage)?;
        std::fs::write(path, data).map_err(|_| Error::Storage)?;
        Ok(true)
    })
    .await
}

#[cfg(mobile)]
async fn export_snapshot(_: tauri::AppHandle, _: Storage) -> Reply<bool> {
    Err(Error::ConnectionOption.into())
}

#[tauri::command]
async fn replace_learning_data(state: State<'_, AppState>, values: Snapshot) -> Reply<()> {
    let store = state.storage.clone();
    blocking(move || store.save(values, true)).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    #[cfg(desktop)]
    let builder = if signed_updates_available() {
        builder.plugin(tauri_plugin_updater::Builder::new().build())
    } else {
        builder
    };
    let result = builder
        .setup(|app| {
            let path = app.path().app_data_dir()?;
            std::fs::create_dir_all(&path)?;
            let instance = std::fs::File::options()
                .create(true)
                .truncate(false)
                .write(true)
                .open(path.join("instance.lock"))?;
            fs2::FileExt::try_lock_exclusive(&instance)?;
            let logs = tracing_appender::rolling::Builder::new()
                .rotation(tracing_appender::rolling::Rotation::DAILY)
                .filename_prefix("sql-atlas")
                .max_log_files(7)
                .build(path.join("logs"))?;
            tracing_subscriber::fmt()
                .with_env_filter("atlas_core=info,sql_atlas=info,tiberius=off")
                .with_ansi(false)
                .with_writer(logs)
                .try_init()
                .ok();
            app.manage(AppState {
                atlas: Atlas::new(&path)?,
                storage: Storage::new(&path)?,
                credentials: tokio::sync::Mutex::new(()),
                _instance: instance,
            });
            let window = &app.config().app.windows[0];
            tauri::WebviewWindowBuilder::from_config(app, window)?
                .on_navigation(|url| {
                    (url.scheme() == "tauri" && url.host_str() == Some("localhost"))
                        || (matches!(url.scheme(), "http" | "https")
                            && url.host_str() == Some("tauri.localhost"))
                })
                .build()?;
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let mut interval = tokio::time::interval(std::time::Duration::from_secs(60));
                loop {
                    interval.tick().await;
                    handle.state::<AppState>().atlas.reap_idle().await;
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            execute_query,
            close_session,
            cancel_query,
            get_database_schema,
            get_session_activity,
            reset_learning_database,
            load_learning_data,
            save_learning_data,
            get_mode,
            test_connection,
            connect_sql_server,
            use_offline_mode,
            list_connections,
            save_connection,
            select_connection,
            delete_connection,
            export_lab_environment,
            replace_learning_data,
            export_learning_data,
            check_for_updates,
            signed_updates_available,
        ])
        .build(tauri::generate_context!());
    match result {
        Ok(app) => app.run(|handle, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                tauri::async_runtime::block_on(async {
                    handle.state::<AppState>().atlas.configure(None).await;
                });
            }
        }),
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(1);
        }
    }
}