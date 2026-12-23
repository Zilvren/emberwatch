$ErrorActionPreference = 'Stop'
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$config = Join-Path $project 'build-windows.json'
Push-Location -LiteralPath $project
try {
    & node tools/pink.cjs --no-interactive build --project $project --platform windows --build-config $config
    if ($LASTEXITCODE -ne 0) { throw "PinK Windows build failed (exit $LASTEXITCODE)." }
    $destination = (Resolve-Path -LiteralPath 'build/windows-release').Path
    & node tools/pink.cjs --no-interactive make --platform windows --dest $destination
    if ($LASTEXITCODE -ne 0) { throw "PinK Windows make failed (exit $LASTEXITCODE)." }
    $exe = Join-Path $destination 'proj/Release/the-end.exe'
    if (!(Test-Path -LiteralPath $exe)) { throw "Native executable missing: $exe" }
    Write-Output "Windows executable: $exe"
} finally {
    Pop-Location
}
