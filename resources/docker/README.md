# SQL Atlas training environment

Use Docker Compose on a supported x86-64 host with at least 4 GB assigned to the database container and room for the full NovaRetail dataset. SQL Server Developer Edition is licensed for development and testing. Open the license terms linked by the SQL Server image before setting `ACCEPT_EULA=Y`.

Copy `.env.example` to `.env` and choose distinct strong passwords. Run `docker compose up -d --build` and check `docker compose logs -f initialize`. The initialization service exits successfully after all five databases are ready. Keep the port bound to loopback. On an ARM machine, use a supported remote x86-64 host for SQL Server.

In SQL Atlas, create a connection with **Training databases** enabled and enter `Server=localhost,1433;Database=SqlLearning;User Id=atlas_student;Password=<your training password>;Encrypt=True;TrustServerCertificate=True`. This certificate setting is for the disposable local lab. Use a valid server certificate for external connections. The training login can modify the training databases. The disposable instance grants the training login server-state access for monitoring experiments. Keep the administrator password outside SQL Atlas.

Stop the lab with `docker compose down`. To start over, confirm the training data can be discarded, then use `docker compose down -v` and start it again. Removing the volume permanently deletes the training databases and their changes. An interrupted first initialization may require this reset.