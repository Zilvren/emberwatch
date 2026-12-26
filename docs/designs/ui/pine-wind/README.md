# The end · A01 林间空地动态评审

2026-12-24 · 三档候选，未定稿。范围仅限星辉高台 A01 的战斗场景。人物、卡牌、战斗 UI 和规则使用当前游戏版本。奖励页、断崖草甸、星辉湖岸和地下房间维持原样。

## 独立手绘图层

在保留 A01 相机、手绘风格和原版取景参照的前提下，重新绘制原先被树遮挡的天空、远林和地面。新画和原图的树形、星点、远景及草地光斑有差别。静态组合见[完整场景](../../../../output/designs/ui/pine-layers/林间空地.png)。

- 1672 × 941 画布由星空与远山、远林与岩坡、月光草甸、主干与树根、近景蕨草与岩石五张绘画叠成。另有一张透明松枝图集，六种画稿在十六个独立挂点复用。每簇松枝单独旋转，固定图层的采样坐标不参与风动。枝条之间的空隙直接露出后面的画层。
- 本地 `output/designs/ui/pine-layers/林间空地.psd` 内有 21 个可编辑图层，记录静止姿态。时间、阵风和命中效果由游戏绘制。原始 PNG 和位置数据在同目录 `paint/` 下。`paint.js` 定义图集范围、挂点和初始朝向。`canopy.js` 负责独立精灵的摆动和分层显示。
- [枝梢特写](../../../../output/designs/ui/pine-wind/tips.mp4)为 C 档。对照页播放结束后停住，需主动重播。旧三段合辑每十秒切换一次版本，仅保留在先前的归档中。新 B 档为连续 24 秒实机。
- 新工作区从 `viking://~/resources/projects/the-end/designs/ui/pine-wind/layers/` 取回六张 PNG 原画与 placement.json 到 `output/designs/ui/pine-layers/paint/`。文件名见 `paint.js`。PSD 可本地重建，执行 `npm install --prefix output/designs/ui/pine-layers/packaging --no-save --ignore-scripts ag-psd@34.2.8 pngjs@7.0.0` 后运行 `node docs/designs/ui/pine-wind/export-layers.cjs`。需要复看前后对照时，从上一级归档的 `canopy/living.mp4` 恢复旧视频到 `output/designs/ui/pine-wind/mask-review/living.mp4`。

## 画面和操作

[静态对照](../../../../output/designs/ui/pine-wind/still.png) · [连续实机](../../../../output/designs/ui/pine-wind/breeze.mp4) · [横屏](../../../../output/designs/ui/pine-wind/landscape.png)

| 版本 | 看哪里 |
| --- | --- |
| [A 静谧月夜](../../../../output/designs/ui/pine-wind/quiet.mp4) | 树隙星光、林间薄雾、月光透射和明暗缓慢变化。树梢和草叶保持静止。 |
| [B 林间微风](../../../../output/designs/ui/pine-wind/breeze.mp4) | A 的基础上增加松枝和草丛的运动，间歇有单叶落下。 |
| [C 活动的森林](../../../../output/designs/ui/pine-wind/living.mp4) | 风从左向右扫过草地，落叶受风偏转。约第 7 秒用打击命中薄壳螺，脚边出现向外散开的草叶。 |

在本地评审页的前六秒对比同一战斗构图。静态与 A 对比原图和新画的构图与光影，A 与 B 对比枝叶，再用 B 与 C 对比阵风和战斗反馈。单独暂停环境时战斗仍会运行。系统开启减少动态效果时，所有候选自动回退到原图。

## 技术与复现

- 在项目根目录执行 `node docs/designs/ui/pine-wind/preview.cjs --build`。工具将当前工程的运行资产复制到 `output/designs/ui/pine-wind/project/`，由 Pink 单独编译 Web Desktop 和 `pine-wind.effect`。只改风力参数或脚本时可略去 `--build`。变更正式工程或材质源码后需重建评审包。
- 本机 `http://127.0.0.1:7465/play.html?wind=breeze` 启动无存档双怪战斗。按 0、A、B、C 切换环境，H 收起或展开评审条。触屏点顶部中央可唤回选择条。
- `presets.js` 定义原画坐标、风量和各层强度。`pine-wind.effect` 用固定取样的底色、薄雾和透光调制处理 A01 的天空、远林和草地，主干、岩石和镜头保持固定。`woodland.js` 在该节点下生成独立草叶、微尘和翻转的落叶。C 读取敌人受击状态与地面挂点，局部草叶由近到远响应。仅在评审时分层，保留原画文件。
- `live.js` 负责预览切换，调用当前 `assets/game/presentation/actors/ShoulderBattle.ts` 的舞台和 `GameDirector` 的减少动态设置。选稿后若正式接入，需要在正式场景生命周期中挂载与回收相应效果。
- 录制使用可用的 Chrome、WebCodecs 与 FFmpeg。将 `FFMPEG_PATH` 指向可执行文件或在 PATH 提供 ffmpeg，然后执行 `node docs/designs/ui/pine-wind/preview.cjs --capture`。通过 Cocos 绘制完成事件采集游戏画布，每秒 30 帧。视频只保留画面。临时工程和媒体均不进入 Git。
