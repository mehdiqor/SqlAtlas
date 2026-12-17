# SQL Atlas

SQL Atlas is a standalone SQL learning application. It bundles 73 lessons in Persian and English, chapter quizzes, simulations, notes and bookmarks. The desktop workspace uses Monaco. On touch devices the workspace uses a SQL text editor with selection and formatting.

## Run locally

Install stable Rust, Node.js and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform. Then run:

```sh
npm ci
npm run dev
```

To build an installer from a checkout:

```sh
npm run build
npm run tauri -- build
```

The desktop app runs through Tauri IPC and bundles all fonts and lesson assets. SQLite is the default. Start in **SQL Lab**, choose the retail or fundamentals dataset, and run the entire editor or a selected statement. **SQLite query plan** shows the planner output without executing the selected statement. SQL Server exercises are marked in offline mode.

## SQL Server

Open **Connections**, enter an ADO-style connection string for a SQL Server login, and choose **Test**, **Connect**, or **Save profile**. Saved connection strings live in the platform credential store. SQL Server uses encrypted connections with certificate validation by default. To work through the SQL Server course on disposable data, select **Training databases** and use the Docker Compose lab from **SQL Server Lab Setup**. See [training setup](resources/docker/README.md).

Each editor tab holds an independent connection. Closing a tab, timing out, or stopping a query disconnects the session and rolls back any open transaction. Already committed changes persist. Connections idle for 20 minutes are reclaimed. Use the actual or estimated plan option in the query toolbar and the Activity view to see sessions your SQL Server login can inspect.

Learning data can be exported or restored as JSON from **Connections**. SQLite learning databases can be reseeded from the workspace. Training SQL Server resets are performed by the owner of the disposable Docker volume.

## Development

- `crates/atlas-core` owns the database adapters, sessions, results, application storage and training export.
- `apps/desktop-mobile/src-tauri` hosts Tauri commands, credential storage, file dialogs and desktop packaging.
- `apps/desktop-mobile/ui` and `content` provide the bundled UI and curriculum.
- `resources` contains the offline seeds and SQL Server training files.

```sh
npm run build
npm test
cargo test --locked --workspace
cargo clippy --locked --workspace --all-targets -- -D warnings
npx playwright-core install chromium
npm run test:ui
```

To exercise the Rust provider against a disposable lab, set `ATLAS_TEST_CONNECTION` to its training login and run `cargo test --locked -p atlas-core --test sql_server -- --ignored`. See [packaging and release](Docs/DEPLOYMENT.md).