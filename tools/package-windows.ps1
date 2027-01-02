param([string]$ReleaseName = ('The-end-Windows-x64-' + (Get-Date -Format 'yyyyMMdd-HHmmss')))
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
if ($ReleaseName -notmatch '^[A-Za-z0-9_-]+$') { throw 'Use letters, digits, underscores or hyphens in the release name.' }
$build = (Resolve-Path -LiteralPath (Join-Path $root 'build/windows-release')).Path
$source = Join-Path $build 'proj/Release'
$data = Join-Path $build 'data'
$output = Join-Path $root 'output/releases'
$stage = Join-Path $output $ReleaseName
$zip = Join-Path $output ($ReleaseName + '.zip')
$evidence = Join-Path $root ('output/verification/' + $ReleaseName)
$scratch = Join-Path $root ('temp/windows-packages/' + $ReleaseName)
foreach ($path in @($stage, $zip, $evidence, $scratch)) {
    if (Test-Path -LiteralPath $path) { throw "Output already exists: $path" }
}
if (!(Test-Path -LiteralPath (Join-Path $source 'the-end.exe'))) {
    throw 'Windows executable missing. Run npm run build:windows first.'
}
$settings = Get-Content -Raw -LiteralPath (Join-Path $source 'Resources/src/settings.json') | ConvertFrom-Json
if ($settings.engine.platform -ne 'windows' -or $settings.launch.launchScene -ne 'db://assets/TheEnd.scene') {
    throw 'Unexpected target platform or start scene.'
}

# Make copies the built data into Release/Resources. Refuse a stale runtime copy.
$resourceCount = 0
foreach ($file in (Get-ChildItem -LiteralPath $data -Recurse -File)) {
    $relative = [IO.Path]::GetRelativePath($data, $file.FullName)
    $target = Join-Path (Join-Path $source 'Resources') $relative
    if (!(Test-Path -LiteralPath $target) -or (Get-FileHash -LiteralPath $file.FullName).Hash -cne (Get-FileHash -LiteralPath $target).Hash) {
        throw "Native resources are stale: $relative. Run npm run build:windows."
    }
    $resourceCount++
}
if ((Get-ChildItem -LiteralPath (Join-Path $source 'Resources') -Recurse -File | Measure-Object).Count -ne $resourceCount) {
    throw 'Native resources contain stale files. Run npm run build:windows.'
}

$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/Installer/vswhere.exe'
if (!(Test-Path -LiteralPath $vswhere)) { throw 'Visual Studio Installer and MSVC are required to prepare the Windows release.' }
$vs = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath | Select-Object -First 1
if (!$vs) { throw 'Visual Studio with MSVC x64 tools was not found.' }
$vc = Join-Path $vs 'VC'
$redist = Get-ChildItem -LiteralPath (Join-Path $vc 'Redist/MSVC') -Directory | Where-Object {
    $_.Name -match '^\d+\.\d+\.\d+$'
} | Sort-Object { [version]$_.Name } -Descending | ForEach-Object {
    Join-Path $_.FullName 'x64/Microsoft.VC143.CRT'
} | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (!$redist) { throw 'The x64 VC143 redistributable DLL directory was not found.' }
$dump = Get-ChildItem -LiteralPath (Join-Path $vc 'Tools/MSVC') -Directory | Where-Object {
    $_.Name -match '^\d+\.\d+\.\d+$'
} | Sort-Object { [version]$_.Name } -Descending | ForEach-Object {
    Join-Path $_.FullName 'bin/Hostx64/x64/dumpbin.exe'
} | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (!$dump) { throw 'MSVC dumpbin.exe was not found.' }

New-Item -ItemType Directory -Path $stage,$evidence,$scratch | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'Resources') -Destination $stage -Recurse
# Windows 10/11 supplies the system UCRT. Use the redistributable Release CRT.
# The current native engine copies libwebpmux.dll although no shipped image imports it.
$exclude = @('msvcp140d.dll','ucrtbased.dll','vcruntime140d.dll','vcruntime140_1d.dll',
             'msvcrt.dll','ucrtbase.dll','libwebpmux.dll')
Get-ChildItem -LiteralPath $source -File | Where-Object {
    $_.Extension -in '.dll','.exe' -and $_.Name -notin $exclude
} | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $stage }
Get-ChildItem -LiteralPath $redist -File -Filter '*.dll' | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $stage -Force
}

$version = if ($settings.CocosEngine) {
    $settings.CocosEngine
} else {
    (Get-Content -Raw -LiteralPath (Join-Path $root '.pink/settings.json') | ConvertFrom-Json).'cocos.engine.version'
}
$engine = @(
    (Join-Path $env:APPDATA "cocos-default/engines/$version"),
    (Join-Path $env:APPDATA "cocos-default/cocos-$version/packages/engine")
) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (!$engine) { throw "Cocos engine directory for $version was not found under $env:APPDATA/cocos-default." }
$notices = New-Item -ItemType Directory -Path (Join-Path $stage 'licenses')
Get-ChildItem -LiteralPath (Join-Path $engine 'licenses') -File -Filter 'LICENSE*' | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $notices.FullName
}
Get-ChildItem -LiteralPath $engine -File | Where-Object { $_.Name -match '^LICEN[CS]E(?:\..*)?$' } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $notices.FullName
}
$instructions = @"
The end · Windows 试玩版
$(Get-Date -Format 'yyyy-MM-dd HH:mm') · PinK / Cocos $version · Windows x64 Release

1. 完整解压 ZIP 到普通文件夹。
2. 双击 the-end.exe 开始游戏。
3. 游戏进度保存在当前 Windows 用户的本地应用数据目录（%LOCALAPPDATA%\the-end）。

适用 64 位 Windows 10 / 11，需支持游戏渲染的显卡和驱动。
随包包含资源及 Visual C++ 运行库，无需安装 PinK、Node.js 或 Visual Studio。
请保留 EXE、DLL、Resources 和 licenses 目录的完整结构。

这是开发中的试玩版本。
"@
$instructions | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $stage 'README.txt')

$dependencies = @()
$missing = @()
foreach ($image in (Get-ChildItem -LiteralPath $stage -File | Where-Object Extension -in '.dll','.exe')) {
    $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($image.FullName))
    try {
        [void]$reader.BaseStream.Seek(0x3C,[IO.SeekOrigin]::Begin)
        $pe = $reader.ReadUInt32()
        [void]$reader.BaseStream.Seek($pe+4,[IO.SeekOrigin]::Begin)
        if ($reader.ReadUInt16() -ne 0x8664) { throw "Non-x64 image: $($image.Name)" }
    } finally { $reader.Dispose() }
    $lines = & $dump /dependents $image.FullName
    if ($LASTEXITCODE -ne 0) { throw "Dependency scan failed: $($image.Name)" }
    $imports = @($lines | ForEach-Object { $_.Trim() } | Where-Object { $_ -match '^[\w.-]+\.dll$' } | Sort-Object -Unique)
    foreach ($dep in $imports) {
        if ($dep -notmatch '^(api-ms-|ext-ms-)' -and
            !(Test-Path -LiteralPath (Join-Path $stage $dep)) -and
            !(Test-Path -LiteralPath (Join-Path "$env:SystemRoot/System32" $dep))) {
            $missing += "$($image.Name): $dep"
        }
    }
    $dependencies += [pscustomobject]@{file=$image.Name;machine='x64';imports=$imports}
}
if ($missing.Count) { throw "Unresolved package dependencies: $($missing -join ', ')" }

Write-Host 'Verifying native game startup, camp rendering and map transition...'
$smoke = & (Join-Path $PSScriptRoot 'verify-windows-native.ps1') -Runtime $stage -EvidenceDirectory (Join-Path $evidence 'smoke')

# A failed native startup must not produce a shareable ZIP.
[IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [IO.Compression.CompressionLevel]::Optimal, $false)
$readback = Join-Path $scratch 'readback'
[IO.Compression.ZipFile]::ExtractToDirectory($zip, $readback)
$fileCount = 0
foreach ($file in (Get-ChildItem -LiteralPath $stage -Recurse -File)) {
    $relative = [IO.Path]::GetRelativePath($stage, $file.FullName)
    $extracted = Join-Path $readback $relative
    if (!(Test-Path -LiteralPath $extracted) -or
        (Get-FileHash -LiteralPath $file.FullName).Hash -cne (Get-FileHash -LiteralPath $extracted).Hash) {
        throw "ZIP readback mismatch: $relative"
    }
    $fileCount++
}
if ((Get-ChildItem -LiteralPath $readback -Recurse -File | Measure-Object).Count -ne $fileCount) {
    throw 'ZIP readback file count mismatch.'
}
$size = (Get-Item -LiteralPath $zip).Length
$report = [ordered]@{
    zip=$zip; directory=$stage; bytes=$size; sha256=(Get-FileHash -LiteralPath $zip).Hash;
    fileCount=$fileCount; extractionVerified=$true; engineVersion=$version;
    executable='the-end.exe'; executableSha256=(Get-FileHash -LiteralPath (Join-Path $stage 'the-end.exe')).Hash;
    platform=$settings.engine.platform; scene=$settings.launch.launchScene;
    runtimeDependencies=$dependencies; unresolvedDependencies=$missing;
    gameResourceFiles=$resourceCount; nativeSmoke=$smoke;
}
$report | ConvertTo-Json -Depth 12 | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $evidence 'report.json')
Write-Output ("Verified Windows x64 release: {0} files, {1:N1} MiB." -f $fileCount, ($size/1MB))
Write-Output $zip
Write-Output ("SHA-256 {0}" -f $report.sha256)
