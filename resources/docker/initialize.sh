#!/usr/bin/env bash
set -euo pipefail

if [[ ! "${ATLAS_STUDENT_PASSWORD}" =~ ^[a-zA-Z0-9_+!@-]{16,128}$ ]]; then
  echo 'Set a training password using at least 16 letters, numbers or _+-!@ characters.' >&2
  exit 1
fi

export SQLCMDPASSWORD="${ATLAS_ADMIN_PASSWORD}"
export STUDENT_PASSWORD="${ATLAS_STUDENT_PASSWORD}"
cd /lab
run_sql() {
  /opt/mssql-tools18/bin/sqlcmd -S sql -U sa -C -b -r1 "$@"
}

run_sql -Q "IF SUSER_ID('atlas_student') IS NULL CREATE LOGIN atlas_student WITH PASSWORD='\$(STUDENT_PASSWORD)'; GRANT VIEW SERVER STATE TO atlas_student; GRANT VIEW SERVER PERFORMANCE STATE TO atlas_student;"
for database in SqlLearning NovaRetail PerformanceLab ConcurrencyLab ArchitectureLab; do
  ready=$(run_sql -h -1 -W -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.extended_properties WHERE 1=0; IF DB_ID('$database') IS NOT NULL EXEC ('SELECT 1 FROM [$database].sys.extended_properties WHERE name=''AtlasReady''');")
  if [[ "$ready" == *$'\n1' ]]; then
    continue
  fi
  run_sql -Q "IF DB_ID('$database') IS NOT NULL THROW 50000, 'Training database exists without its initialization marker. Reset the disposable volume to retry.', 1; CREATE DATABASE [$database]; ALTER DATABASE [$database] SET RECOVERY SIMPLE;"
  case "$database" in
    NovaRetail) run_sql -d "$database" -i sql/Retail.sql ;;
    PerformanceLab) run_sql -d "$database" -i sql/Course.sql,sql/Performance.sql ;;
    ArchitectureLab) run_sql -d "$database" -i sql/Course.sql,sql/Architecture.sql ;;
    *) run_sql -d "$database" -i sql/Course.sql ;;
  esac
  run_sql -d "$database" -Q "CREATE USER atlas_student FOR LOGIN atlas_student WITH DEFAULT_SCHEMA=dbo; ALTER ROLE db_owner ADD MEMBER atlas_student; EXEC sys.sp_addextendedproperty N'AtlasReady',1;"
done