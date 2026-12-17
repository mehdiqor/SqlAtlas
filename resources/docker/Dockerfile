FROM ubuntu:22.04 AS download
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL --retry 8 --retry-all-errors -C - 'https://packages.microsoft.com/ubuntu/22.04/mssql-server-2022/pool/main/m/mssql-server-fts/mssql-server-fts_16.0.4335.5-4_amd64.deb' -o /tmp/fts.deb
RUN echo '794594e6eb43c916e8bdd4339b16c844138c863a31945b2e2896bde1e757f7a2  /tmp/fts.deb' | sha256sum -c - && dpkg-deb -x /tmp/fts.deb /fts
FROM mcr.microsoft.com/mssql/server@sha256:aa8b3d8c1fcfbc2613c30c9f47df4cdb83cca7d1af3793809be23d9268dc8aff
COPY --from=download /fts/ /
USER mssql