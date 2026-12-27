# Package an already verified Pink/Cocos web export. No rebuild or network calls.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$src = (Resolve-Path -LiteralPath (Join-Path $root 'build/web-desktop')).Path
$release = Join-Path $root 'output/releases'
[System.IO.Directory]::CreateDirectory($release) | Out-Null
$target = Join-Path $release 'The-end-four-suit-web.zip'
$index = Join-Path $src 'index.html'
$config = Get-Content -Raw -LiteralPath (Join-Path $src 'src/settings.json') | ConvertFrom-Json
if (-not (Test-Path -LiteralPath $index) -or -not $config.screen.exactFitScreen) {
    throw 'Run npm run build:web before packaging.'
}
$launcher = @'
const { servePreview } = require('./serve-preview.cjs');
const { join } = require('node:path');
const { execFile } = require('node:child_process');
const port = Number(process.env.PORT || 7480);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid local port');
const app = servePreview({ directory: join(__dirname,'game'), port, label:'The end' });
app.on('listening', () => {
    if (process.platform === 'win32' && !process.argv.includes('--no-browser')) {
        execFile('explorer.exe',['http://127.0.0.1:'+port+'/'], { windowsHide: true });
    }
});
app.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? 'Port in use. Close the previous game server or set PORT to another local port.' : e.message);
    process.exitCode=1;
});
'@
$cmd = @'
@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 is required. Open README.txt for setup.
  pause
  exit /b 1
)
node play.cjs
if errorlevel 1 pause
'@
$instructions = @'
The end · 四面骰试玩版
2026-12-20 · Pink/Cocos Web Desktop

完整解压后在 Windows 上双击 Play.cmd。电脑需安装 Node.js，开发与验证使用 Node 24。无需安装 Pink 或 npm 依赖。
其他系统可在解压目录中运行 node play.cjs，再用浏览器打开 http://127.0.0.1:7480/ 。
窗口保持运行即可继续游戏。关闭命令行窗口会结束本次本地服务。请勿直接双击游戏目录中的 HTML 文件。
游戏只在本机回环地址提供服务。存档保存在当前浏览器对应的地址与端口中。试玩包端口 7480，与开发环境的 7457 分开。

从星空营地进入迷宫，选标准档体验 3 体力的四面骰。青色面具代表当前位置，带墨圈的地点可以前往。
战斗时点左上四色罗盘查看规则。牌与骰面同花色时当令。四灯齐亮后的下一次前进产生满轮。
点牌再点目标或把牌拖向敌人。营火可以留到以后，踏入后须恢复或升级一张牌才能继续。到达裂隙可主动撤离。
击败首领后可以通关或继续深入。血量不会因为深入而回满。失利时只有安全箱内的物资卡能带回。

本包是可玩验证版，战斗主角和怪物采用无色白模。玩法、参数和视觉可继续调整。
'@
function Add-PlayText([System.IO.Compression.ZipArchive]$archive,[string]$entry,[string]$content) {
    $dest = $archive.CreateEntry($entry)
    $writer = [System.IO.StreamWriter]::new($dest.Open(),[System.Text.UTF8Encoding]::new($false))
    try { $writer.Write($content) } finally { $writer.Dispose() }
}
$fileStream = [System.IO.File]::Open($target, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
$zip = [System.IO.Compression.ZipArchive]::new($fileStream,[System.IO.Compression.ZipArchiveMode]::Create)
try {
    Add-PlayText $zip 'Play.cmd' ($cmd.Replace("`r",'').Replace("`n","`r`n"))
    Add-PlayText $zip 'play.cjs' $launcher
    Add-PlayText $zip 'README.txt' $instructions
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $PSScriptRoot 'serve-preview.cjs'),'serve-preview.cjs') | Out-Null
    foreach ($file in (Get-ChildItem -LiteralPath $src -Recurse -File)) {
        if ($file.Extension -eq '.map') {continue}
        $relative = [System.IO.Path]::GetRelativePath($src,$file.FullName).Replace('\','/')
        if ($relative.StartsWith('..') -or $file.LinkType) {throw "Unexpected path $relative"}
        $level = if ($file.Extension -in @('.png','.jpg','.jpeg','.ogg','.mp3','.webp')) {
            [System.IO.Compression.CompressionLevel]::NoCompression
        } else { [System.IO.Compression.CompressionLevel]::Optimal }
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,"game/$relative",$level) | Out-Null
    }
} finally {
    $zip.Dispose()
    $fileStream.Dispose()
}
$copy = [System.IO.Compression.ZipFile]::OpenRead($target)
try {
    foreach ($entry in $copy.Entries) {
        if (-not $entry.FullName.StartsWith('game/')) {continue}
        $file = Join-Path $src $entry.FullName.Substring(5)
        $stream = $entry.Open()
        try {
            $digest = [Convert]::ToHexString([System.Security.Cryptography.SHA256]::HashData($stream))
            if ($digest -cne (Get-FileHash -LiteralPath $file).Hash) {throw "Mismatch $file"}
        } finally { $stream.Dispose() }
    }
    Write-Output ("Verified {0} entries, {1:N1} MiB. {2}" -f $copy.Entries.Count,((Get-Item -LiteralPath $target).Length/1MB),$target)
} finally { $copy.Dispose() }
