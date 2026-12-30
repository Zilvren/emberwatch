# The end Windows 原生试玩包

适用项目为 The end。2026-12-28（北京时间）更新。PinK / Cocos 4.0.0-beta.1，Windows x64 Release。

**当前状态**　2026-12-28 17:55 版通过素材一致性、Windows 攻击牌瞄准回归、原生启动、分辨率切换、依赖检查与 ZIP 解压验证。朋友电脑的实际体验仍待确认。

2026-12-21 修复版来源为 `codex/four-suit-rebuild`，HEAD `aeaed73320db2ad9792d8137410dc6f6dd7c2cd1`。该版游戏资源来自当日 00:20:55 左右的工作区构建。

OpenViking 文档位于 `viking://~/resources/projects/the-end/docs/windows-game-export.md`。

## 当前可分享的试玩包

- `output/releases/The-end-Windows-x64-20261228-175553.zip`，198,365,472 字节（189.2 MiB）。
- 完整解压后打开 `the-end.exe`，随包保留 `Resources` 和 DLL。
- ZIP SHA-256 为 `0FB93AC46A26CA3DA9D1A41927024B5815CB282BB2FC4DDDCCFC17D75C2471ED`。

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

## 2026-12-28 · Windows 攻击牌选中瞄准

适用项目为 The end Windows x64 Release。17:55 版修复了单击攻击牌后，鼠标移入怪物区域时瞄准线停止跟踪的问题，已完成本机验证。

Cocos 在命中怪物交互节点时会消费鼠标移动事件，全局 `Input.EventType.MOUSE_MOVE` 收不到这一段移动。网页使用 DOM 捕获阶段跟踪指针。原生端现在通过 `assets/game/presentation/GameDirector.ts` 在游戏根节点捕获子节点的鼠标移动，同时用全局监听接收空白区域的移动。

- 在隔离的同一份战斗存档中回放单击《打击》、移动到怪物、单击确认。旧版瞄准线停在怪物边缘，目标保持未锁定。修复版按指针移动锁定目标，确认后攻击结算一次，敌人生命由 42 降至 33，体力由 3 降至 2。此方法在 Windows JSB 鼠标输入链路复测。
- 本次 Windows 构建与同期正式 Web Desktop 的主游戏和资源包中，513 个原始素材及序列化导入文件逐字节一致。对照记录位于 `output/verification/web-windows-parity-20261228/drag-fix-resource-parity.json`。
- 17:55 ZIP 中 611 个文件通过解压校验，隔离的原生启动烟测无 JavaScript 错误。打包和输入回归的证据分别位于 `output/verification/The-end-Windows-x64-20261228-175553/` 和 `output/verification/web-windows-parity-20261228/`。

## 2026-12-28 · Windows 和网页素材一致性

适用项目为 The end。16:46 版解决了 Windows 素材缓存问题并完成本机验证。16:36 版保留旧素材。

Cocos 在 Windows 增量构建中发现目标目录已有同 UUID 图片时会跳过复制。16:36 版使用新版 SpriteFrame 数据和旧版图片，导致插画图集、卡背、遗物、体力槽和敌方意图的部分切片越界。例如体力槽元数据为 537 × 554，16:36 版带的是 256 × 256 的旧图片。此前打包只核对构建结果与解压内容一致，原生烟测记录了这些错误但仍通过。

`build-windows.json` 显式使用 PinK 的 `buildMode: normal`，每次构建先重新生成 Windows 的 `data` 目录，复用 CMake 原生工程。`tools/windows-native-smoke.js` 现在将原生启动和渲染期间的 JavaScript 错误视为打包失败。

- 与同期 Web Desktop 构建相比，187 个同路径的图像、音频等原始资源逐字节相同。更新了旧包的 18 个同路径资源，清除了 38 个旧原始资源文件。资源对照见 `output/verification/windows-assets-20261228/asset-parity.json`。
- 解压版通过营地、地图和分辨率切换检查，经正常探索命令进入首区实际战斗。原生渲染中体力底座使用 537 × 554 的正确贴图，六张手牌均绑定了有效插画切片。此轮原生读回没有 JavaScript 错误。战斗证据见 `output/verification/windows-assets-20261228/zip-readback-battle/`。
- 611 个 ZIP 文件完成解压和逐文件校验，43 个 PE 文件通过 x64 与依赖检查。正式打包报告见 `output/verification/The-end-Windows-x64-20261228-164648/report.json`。

## 2026-12-28 · Windows 分辨率和高 DPI

已接入 The end Windows x64 Release，使用 GLES3。16:36 版完成了当时的本机原生和解压回读验证。

旧 EXE 缺少 DPI 感知声明。125% 显示缩放下，Windows 会把进程画面放大，字体和其他图形一起变软。上一次裁切修复停用了原生端的网页固定渲染档位。新版 EXE 在 `native/engine/win64/the-end.manifest` 声明 Per-Monitor V2，`native/engine/win64/WindowsDisplay.cpp` 通过 Cocos 原生窗口设置当前游戏客户区，窗口和渲染表面使用同一组物理像素。

Windows 设置仍使用现有 16∶9 和 16∶10 档位。档位按显示器工作区和窗口边框尺寸启用。切换即时生效并保存，选择自动可随窗口手动调整。地图顶栏按显示尺寸提高数字的字形绘制密度，保留原有字号和布局。相关界面代码位于 `assets/game/presentation/platform/WebViewport.ts`、`assets/game/presentation/ui/ResolutionPicker.ts` 和 `assets/game/presentation/ui/ExpeditionBar.ts`。

- 原生烟测与解压包复测均从营地进入地图，切换了 1280 × 720 和 1920 × 1200，验证实际窗口和渲染表面一致、档位选中并保存，以及恢复自动档。Win32 实测 DPI 120，进程窗口处于 Per-Monitor V2。
- 1920 × 1200 下地图生命数字以 44 像素字号绘制，再以 0.5 倍挂载。网页 30 项分辨率检查通过。原生启动日志仍记录精灵帧尺寸相关的 Cocos 3300 与 3301 消息。
- 768 个文件逐个通过 ZIP 解压校验。43 个 PE 文件均为 x64，静态依赖均能在包内或当前 Windows 中解析。真实外部设备和不同 DPI 显示器之间拖动的表现待验证。
- 构建与复测证据分别位于 `output/verification/The-end-Windows-x64-20261228-163638/` 和 `output/verification/windows-display-20261228/`。

## 2026-12-28 · Windows 窗口裁切

适用项目为 The end。Pink/Cocos 4.0.0-beta.1 Windows x64 Release 的窗口尺寸、地图控件位置与命中已通过下列技术检查。

Windows JSB 提供模拟 DOM，`getElementById('GameDiv')` 可以返回占位元素。此前 `assets/game/presentation/platform/WebViewport.ts` 将 Windows 判为网页，调用网页端的双倍渲染策略，将 1920 × 1080 的窗口渲染表面设为 3840 × 2160。可见区域因此只显示放大画面的局部，地图楼层数字偏向右缘，背包、设置和底部操作可能超出窗口。

原生端现在由引擎按客户端尺寸管理渲染表面。原生设置面板显示实际窗口尺寸，固定渲染档位仅在网页端可选。相关实现为 `assets/game/presentation/platform/WebViewport.ts`、`assets/game/presentation/ui/ResolutionPicker.ts` 和 `tools/windows-native-smoke.js`。

- `npm run build:windows` 的 Build、Make 成功。项目 Release 配置关闭 Vulkan，本机使用 GLES3，在 800 × 600 窗口通过营地与地图渲染检查。启动日志仍记录了精灵帧尺寸相关的 Cocos 3300、3301 报错。
- 隐藏 Release 窗口按实际客户区测量值向 JSB 补发缩放事件，覆盖 1280 × 800、1920 × 1080、2048 × 1081 和 1024 × 768。渲染表面等于窗口尺寸，地图楼层居中，牌组、背包与设置按钮通过引擎命中检查，底部地图控件在窗口范围内。未验证实体屏幕上手动最大化和还原时的窗口事件交付。
- Vulkan Debug 隔离副本仅应用平台判断修复后，1280 × 800 的窗口和渲染表面已一致，后续强制缩放仍触发 `VKDevice.cpp` 第 649 行断言。该断言的原生根因未确认。
- Web Desktop 构建、30 项浏览器分辨率检查、19 项分辨率和布局测试、工坊校验与浏览器回归通过。完整测试 543 项中 517 项通过，26 项涉及遭遇规则或遗物流程的测试失败。证据目录为 `output/verification/windows-viewport-20261228/`。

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
