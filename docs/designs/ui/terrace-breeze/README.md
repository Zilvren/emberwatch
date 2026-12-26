# The end · 断崖草甸与星辉湖岸的微风

2026-12-24 · 以 A01「林间微风」为动态强度参照。两张新背景为待评审版本，在独立 Pink/Cocos Web Desktop 构建中运行。保留原有 `slate-shelf` 和 `reed-bank` 正式资源，战斗数值、交互和地图判定均未修改。

| 地点 | 实机 | 无遮挡场景 | 主要观察点 |
|---|---|---|---|
| 断崖草甸 | [战斗](../../../../output/designs/ui/terrace-breeze/cliff.mp4) | [草甸](../../../../output/designs/ui/terrace-breeze/cliff-landscape.mp4) | 山口与崖顶草叶错相摆动，垂藤、石楠和野花各有独立的根部，远处的雾沿山谷漂移 |
| 星辉湖岸 | [战斗](../../../../output/designs/ui/terrace-breeze/lake.mp4) | [湖面](../../../../output/designs/ui/terrace-breeze/lake-landscape.mp4) | 松枝与芦苇分层。水面反射由不同尺度的波列交错产生，叠加少量间歇涟漪，靠近石块和岸线时衰减 |

## 复现与交付

- 用 `node docs/designs/ui/terrace-breeze/preview.cjs --build` 编译评审包。已构建可省略 `--build`。在 `http://127.0.0.1:7466/play.html` 进入无存档双怪战。B 和 C 切换地点，0 和 1 切换原画与微风，V 临时隐藏角色和操作界面，H 收起评审条。
- `landscapes.js` 保存独立图层的切片、挂点、角度和响应强度。`terrace-breeze.effect` 控制草地受光、雾与水面反光。与 `../pine-wind/` 复用加载、摆动、绘制和录制逻辑。每张重绘底图只清除需要独立摆动的植物，保留固定远景。湖岸底图为 1671 × 941，在 1672 × 941 画布上对齐。
- 素材、PSD 和录屏仅放在 `output/designs/ui/terrace-breeze/`。新工作区可从 `viking://~/resources/projects/the-end/designs/ui/terrace-breeze/` 取回 meadow-clearing、meadow-sprigs、water-clearing、lake-sprigs 四张 PNG 和两个 placement.json 文件，放入该目录的 `paint/`。录屏与实机截图放在上一级。改动参数后使用新配置重新导出。
- 在 A01 评审用的 `output/designs/ui/pine-layers/packaging` 安装 ag-psd@34.2.8 与 pngjs@7.0.0 后，用 `node docs/designs/ui/terrace-breeze/export-layers.cjs` 导出可编辑的静态分层 PSD。每张 PSD 有一张固定底图及独立植物层，水纹、雾、光影与草浪由运行时代码绘制。
- 通过 `FFMPEG_PATH` 或 PATH 提供 FFmpeg，用 `node docs/designs/ui/terrace-breeze/preview.cjs --capture` 检查切换、静止区域及模拟手机横屏输入并采集无声游戏画布。[检查记录](../../../../output/designs/ui/terrace-breeze/checks.json)。
