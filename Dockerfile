FROM node:24-alpine AS editor
WORKDIR /work
COPY package*.json ./
RUN npm ci --omit=dev
COPY Client/ Client/
RUN npm run build
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Src/SqlAtlas.csproj .
RUN dotnet restore
COPY Src/ .
RUN dotnet publish --no-restore -c Release -o /out
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
USER $APP_UID
ENTRYPOINT ["dotnet","SqlAtlas.dll"]
COPY --from=editor /work/Src/wwwroot/vendor ./wwwroot/vendor