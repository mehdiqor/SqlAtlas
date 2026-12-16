# SQL Atlas

An interactive SQL Server course in Persian and English. Work through 73 lessons, open a real T-SQL session in the browser, and inspect what SQL Server actually did.

![Course overview](Docs/overview.png)

## Try the demo without Docker

Browse the [project images](Demo/) or open the [standalone HTML demo](Demo/Demo.html). On GitHub, choose **Download raw file**, then open the downloaded file in your browser. It works offline.

For a quick test, open **SQL Lab**. The first query shows sales for eight cities. Add `LIMIT 3` before the final semicolon and press **Ctrl + Enter** to see the top three.

The demo runs SQLite in your browser. For T-SQL, actual execution plans and multi-session exercises, [run the full SQL Server app](#run-locally).

## Run locally

Use Docker Desktop with Linux containers on x86-64. This is a disposable, single-user development lab. The Compose file accepts the SQL Server Developer license, enables Agent and installs Full-Text Search. Only use it for development and testing.

On Windows, run `Start.bat` or `./Start.ps1`. On Linux or macOS with an x86-64 Docker host, use the commands below from the repository root.

```sh
test -f .env || (umask 077 && printf 'ATLAS_PASSWORD=Az8_%s' "$(openssl rand -hex 32)" > .env)
docker compose up -d --build --wait
```

Open [SQL Atlas](http://127.0.0.1:5086) or jump straight to [SQL Lab](http://127.0.0.1:5086/#lab). The first build downloads the images and packages. Startup seeds five databases before the web service accepts requests.

## Try three experiments

1. **Sales by city** — Run the opening query. Enable **Actual plan** and **IO & time**, then inspect the operator tree and logical reads. Use **Challenges** for five editable retail exercises.
2. **Deadlock** — Open [lesson 4-6](http://127.0.0.1:5086/#4-6) and choose **Open in SQL Lab**. Load and run steps 1 and 2, start step 3 and run step 4 while 3 waits. Watch Activity and look for error 1205 in the victim tab. Run the final rollback step in both tabs.
3. **Language switching** — Start a transaction. Toggle فارسی and EN in the header, then check `SELECT @@SPID, @@TRANCOUNT;`. The session stays open. Finish with `ROLLBACK;`. The language control changes learning text while preserving English technical notes, code and user input.

![SQL Lab with real SQL Server results](Docs/workspace.png)

## Design

```mermaid
flowchart LR
  Browser[Course and Monaco] -->|HTTP| API[ASP.NET Core 10]
  API -->|WebSocket| Browser
  API --> Tabs[Session registry]
  Tabs -->|SqlClient per tab| DB[(SQL Server 2022 Developer)]
  API -->|Fixed bootstrap scripts| DB
```

- **Course** — Five chapters with recall questions, exercises, chapter projects, quizzes and step-by-step simulations. Drafts, history, notes, bookmarks, preferences and progress use browser storage.
- **Workspace** — Monaco Editor, schema completion, SQL formatting, selection execution, GO batches, multiple results, PRINT messages, cancellation and graphical actual plans.
- **Concurrency** — Independent, non-pooled connections per tab and a separate read-only activity query. Each student login is a database owner in its own training database and can inspect server state. Arbitrary editor text never runs on the bootstrap connection.
- **Data** — NovaRetail contains 500,000 orders, two million items, 655,345 payment attempts, 400,000 shipments and 45,000 refunds. PerformanceLab has a deliberately skewed customer distribution. SqlLearning, ConcurrencyLab and ArchitectureLab preserve the small lesson fixtures.

## Tests

Use Node.js 24 and a running **disposable** stack. Integration tests reset SqlLearning, ArchitectureLab and ConcurrencyLab. They create objects and modify rows. Avoid concurrent manual work on that instance.

```sh
npm ci
npm run build
npm test
node Tests/browser.mjs
node Tests/locales.mjs
```

The browser suites use Edge by default. Set `CHROME_BIN` to a Chromium executable for another installation and `ATLAS_URL` to override the local base URL. See [deployment and test details](Docs/DEPLOYMENT.md) and the [OpenAPI document](http://127.0.0.1:5086/openapi/v1.json).

## Scope

This server deliberately accepts arbitrary T-SQL from its trusted local user. Keep it on loopback. Do not expose it to the internet, point it at business databases or store sensitive SQL in browser history. The standalone instance supports replication and availability diagnostics. It does not provision a publisher/subscriber pair or an Always On cluster.

The web assets include Inter, Vazirmatn and Instrument Serif under the SIL Open Font License. Font notices are in the course stylesheet and [Instrument Serif license](Docs/Instrument-Serif-LICENSE.txt). The client build copies the Monaco Editor and SQL Formatter licenses to the vendor directory.