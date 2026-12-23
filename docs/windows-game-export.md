# The end Windows 原生试玩包

适用项目为 The end。2026-12-21（北京时间）更新。PinK 0.0.2.1 / Cocos 4.0.0-beta.1，Windows x64 Release。

**状态**　修复版原生启动、营地及地图渲染、真实遭遇内出牌、依赖检查、ZIP 解压回读均通过。首轮 Windows 包因启动黑屏已废弃，朋友电脑的兼容性和用户的鼠标实玩、视觉与听感验收仍待确认。

来源为 `codex/four-suit-rebuild`，HEAD `aeaed73320db2ad9792d8137410dc6f6dd7c2cd1`。修复包的游戏资源来自 00:20:55 左右的工作区构建，包含当时已保存的改动。

OpenViking 文档位于 `viking://~/resources/projects/the-end/docs/windows-game-export.md`。

## 当前可分享的试玩包

- `output/releases/The-end-Windows-x64-20261221-002730.zip`，170,821,581 字节（162.9 MiB）。
- `output/releases/The-end-Windows-x64-20261221-002730/the-end.exe` 为同版本独立运行文件。
- ZIP SHA-256 为 `B53FB306DFD5B70BA0669647E8CF634FD5262C948FB363D6CC7A85422FF60900`。

朋友在 64 位 Windows 10 / 11 上完整解压后双击 `the-end.exe`。随包提供 Cocos 运行库、Visual C++ x64 Release 可再分发 DLL 和引擎第三方许可文本。存档由原生 FileUtils 保存在 `%LOCALAPPDATA%\the-end`。

首轮未带启动检查的 ZIP 已移至 `temp/windows-release/rejected-initial/`，旧解压目录加有废弃标记。修复版带时间戳，便于区分每次交付。

## 以后重新生成

开发机安装 Node 24、PowerShell 7、PinK 对应的 Cocos SDK，以及 Visual Studio 2022 的 C++ 开发工具和 Windows SDK。工程根目录执行：

```powershell
npm run release:windows
```

命令依次检查内容、资产、类型，按 `build-windows.json` 调用 PinK Build 和 Make，并生成新的带时间戳的 ZIP。打包前运行隔离的 Windows 原生启动及地图渲染测试。测试通过后核对依赖、压缩、重新解压并逐文件核对哈希。交付目录和压缩包位于 `output/releases/`，验证证据位于 `output/verification/同名目录/`。

需要在 PinK 查看过程时，打开 Build & Publish → Native Platform → Windows，设定主游戏启动场景 `TheEnd.scene`、输出名 `windows-release`、Windows x64、关闭 Debug 和 Source Map。点击 Build 和 Make 完成两个原生阶段。使用 `npm run build:windows` 可单独执行项目已配置的构建，使用 `npm run package:windows` 对已有的完整 Windows 构建运行启动检查和打包。

相关实现为 `package.json`、`build-windows.json`、`tools/build-windows.ps1`、`tools/package-windows.ps1`、`tools/verify-windows-native.ps1`、`tools/windows-native-smoke.js`。脚本使用工程设置发现 Cocos SDK、通过 VS Installer 查找 MSVC 工具及运行库。测试修改的是独立副本的主脚本，压缩包保持正常游戏入口。

## 黑屏定位与修复

首轮 EXE 创建了原生窗口，但游戏初始化中断。用户确认运行时黑屏。诊断日志 `temp/windows-release/native-startup-trace.txt` 捕获到 `GameDirector.onLoad -> message` 读取尚未初始化的 `game.phase`。主场景已加载，游戏会话仍不存在。

修复资源构建采用加入空值保护的最新 `GameDirector.message`，并在 `GameDirector.initialize` 明确排除原生平台的浏览器 URL 查询解析。JSB 中存在 location 对象而 URLSearchParams 未定义，直接解析会造成另一处初始化异常。

原生端通过 `assets/game/presentation/audio/NativeGameAudio.ts` 使用 Cocos Native AudioEngine，复用原有音乐、音效、音量和提示音配置。程序在本地缓存生成六种配置驱动的提示音 WAV，支持乐曲切换、静音及前后台状态。原生翻牌音效的细微变调和声像偏移仍待复现。

## 验证记录

- `npm run build:windows` 和 `npm run package:windows` 实际通过；内容、资源和 TypeScript 检查通过。
- 原生目标是 x64 Release，主入口为 `db://assets/TheEnd.scene`。最终 560 个 Release 资源文件逐个 SHA-256 与 PinK 输出一致。
- 包内 43 个 PE 文件均为 x64，静态导入依赖在包内或当前 Windows 系统中可解析，未发现缺失依赖。
- 637 个 ZIP 文件完整解压并逐个 SHA-256 核对。
- 使用独立 QA 目录及存档启动原生 EXE，初始化出 shelter 阶段、营地屏幕可见。通过 GameDirector 的正式出发命令进入 map 阶段，地图屏幕可见。营地和地图分别读回非黑的 800 × 600 原生 RenderTexture。
- 对同一交付目录追加战斗验证，通过正常探索命令进入首区遭遇，battle 屏幕可见并读回非黑的战斗画面。调用 GameDirector 的出牌入口打出 `suit_b1`，规则 revision 从 6 变为 7，产生出牌、伤害敌人及卡牌结算事件。两次原生测试无捕获的 JavaScript 错误。营地、战斗均观察到活动的原生音频实例。
- 测试使用原生隐藏进程及游戏内部命令，画面为引擎读回证据。用户停止 Computer Use 后未继续操作用户桌面，鼠标操作和实际扬声器听感仍待体验。
- 本机通过模拟 JSB 播放器检查六种 WAV、音乐切换、抽弃牌、静音与资源释放。

原生启动检查和打包记录为 `output/verification/The-end-Windows-x64-20261221-002730/report.json`。营地、地图截图在同目录的 `smoke/`，追加的战斗截图与报告在 `battle-smoke/`。首次错误及后续修复日志在 `temp/windows-release/`。结构化摘要归档于 `viking://~/resources/projects/the-end/docs/windows-game-export-20261221.json`。
