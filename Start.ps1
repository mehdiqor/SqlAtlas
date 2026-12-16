$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) {
    $random = [byte[]]::new(32)
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    $generator.GetBytes($random)
    $generator.Dispose()
    [IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'), 'ATLAS_PASSWORD=Az8_'+[Convert]::ToBase64String($random))
}
docker compose up -d --build --wait
if ($LASTEXITCODE) {throw 'Docker Compose failed'}
docker compose port web 8080