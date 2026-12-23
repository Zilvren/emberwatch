param(
    [Parameter(Mandatory)][string]$Runtime,
    [Parameter(Mandatory)][string]$EvidenceDirectory
)
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $Runtime).Path
$evidence = [IO.Path]::GetFullPath($EvidenceDirectory)
if (Test-Path -LiteralPath $evidence) { throw "Smoke output already exists: $evidence" }
New-Item -ItemType Directory -Path $evidence | Out-Null
$testRuntime = Join-Path $evidence 'runtime'
New-Item -ItemType Directory -Path $testRuntime | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'Resources') -Destination $testRuntime -Recurse
Get-ChildItem -LiteralPath $source -File -Filter '*.dll' | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $testRuntime
}
# JSB's writable path uses the executable name. The probe has its own save slot.
$exeName = 'TheEnd-native-smoke-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.exe'
$exe = Join-Path $testRuntime $exeName
Copy-Item -LiteralPath (Join-Path $source 'the-end.exe') -Destination $exe

$probe = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $PSScriptRoot 'windows-native-smoke.js')
$outputLiteral = ConvertTo-Json -Compress -InputObject ($evidence.Replace('\','/'))
$probe = $probe.Replace('__THE_END_NATIVE_SMOKE_PATH__', $outputLiteral)
$main = Join-Path $testRuntime 'Resources/main.js'
$original = Get-Content -Raw -Encoding UTF8 -LiteralPath $main
[IO.File]::WriteAllText($main, $probe + "`n" + $original + "`n;globalThis.__theEndNativeSmokeStart();`n", [Text.UTF8Encoding]::new($false))

$process = Start-Process -FilePath $exe -WorkingDirectory $testRuntime -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $evidence 'stdout.txt') -RedirectStandardError (Join-Path $evidence 'stderr.txt')
$resultPath = Join-Path $evidence 'native-smoke.json'
try {
    $result = $null
    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    while ([DateTime]::UtcNow -lt $deadline) {
        if (Test-Path -LiteralPath $resultPath) {
            try { $result = Get-Content -Raw -Encoding UTF8 -LiteralPath $resultPath | ConvertFrom-Json } catch {}
            if ($null -ne $result) { break }
        }
        $process.Refresh()
        if ($process.HasExited) { break }
        Start-Sleep -Milliseconds 500
    }
    if (!$result -or !$result.passed) {
        $log = Join-Path $evidence 'startup.log'
        if (Test-Path -LiteralPath $log) { Get-Content -LiteralPath $log -Tail 25 | Write-Host }
        $reason = if ($result) { $result.error } else { 'No completed smoke result.' }
        throw "Windows native startup verification failed: $reason Evidence: $evidence"
    }
    Write-Host "Native smoke passed: camp -> map; evidence: $evidence"
    $result
} finally {
    $process.Refresh()
    if (!$process.HasExited) { Stop-Process -Id $process.Id }
}
