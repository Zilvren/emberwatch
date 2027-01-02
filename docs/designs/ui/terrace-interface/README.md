# The end · 星辉高台地图界面

2027-01-02 · 星辉高台沿用 A 青石横栏。楼层和背包容量已从顶栏移除，保留牌组张数与背包入口。全图与战斗地图共用卷轴，图例按钮使用 A 版索引页，展开为压暗的折角图鉴。可前往目标采用 BC 金色虚线与轻微地面映光。见[行路与图鉴验收](../../../art-validation.md#terrace-journey)。现行地图不因窗口高于宽度切回旧羊皮卷。

正式入口在 `assets/game/presentation/map/` 及 `ui/ExpeditionBar.ts`。地图的地标、迷雾、线条与青石透明度配置见 `assets/config/presentation/terrace.json`。窗口只改变取景和控件比例，战斗查看地图仍为只读。通过 `npm run build:web` 导出，再用 `node tools/qa/terrace-motion.cjs` 检查切换窗口、环境动效和战斗查看地图。

## 2027-01-02 · 单次开锁已接入

地图节点只对相邻门锁提供开锁操作。鼠标单击、触屏轻触、手柄聚焦后按一次确认，直接执行 `gate-breach-<edgeId>`。风险说明由 `TerraceFeedback.ts` 显示。拖动地图、只读查看和选中焦点均不会开锁。规则仍由 `ExtractionMapState.ts` 校验，开锁不移动玩家。

## 2027-01-02 · 行路反馈已接入

`TerraceFeedback.ts` 负责悬停、按压与提示。`TerraceFlag.ts` 和树冠取样同一阵风。`GameDirector.ts` 在命令成功后播放 `TerraceJourney.ts` 的行进或开锁动作，不重复结算。只有主动开锁才启动 `TerraceMist.ts` 的消雾过程。暂留奖励从既有进度恢复，入口仍为当前节点。

## 历史对照

以下为选稿时的独立试配记录，包含当时的建议和原版截图。复现旧四版需用选择 A 之前的 Web Desktop 导出。当前导出只加载已选定的 A 版，不叠加试配脚本。

[选路对照](../../../../output/designs/ui/terrace-interface/compare-field.png) · [全图](../../../../output/designs/ui/terrace-interface/compare-overview.png) · [手机横屏](../../../../output/designs/ui/terrace-interface/compare-phone.png) · [图例](../../../../output/designs/ui/terrace-interface/B-legend.png) · [交互记录](../../../../output/designs/ui/terrace-interface/checks.json)

## 玩家看什么

先判断自己在哪、可以走哪条路，再读远处的走向。保留已确认的林缘坡面、林木和湖水动效、B 手绘信物、罗盘、金色指针、短划虚线与连续迷雾。未揭示节点改用小空心环，压低原有同心圆的视觉比重。连续雾略透出地形，淡红区域仍表示高价值。锁和危级提示沿用游戏内容。高亮、图例及连线共用这份地图的状态。没有改节点坐标、可达条件、事件、宝箱数量或存档。

顶栏用图标和数字表示生命、物资、楼层、牌组、背包容量与设置。候选稿共用手绘心形、物资木箱、叠层石台，保留原牌组、背包和齿轮。全图、定位、图例分别使用纸卷、罗盘和翻开的书。数字与图例按展示尺寸的三倍栅格化。

| 方案 | 顶部信息 | 缩放、全图、定位与图例 |
| --- | --- | --- |
| 现行 | 深色整栏 | 左右两角 |
| A 青石横栏 | 采用战斗青石贴图与 40% 透明度 | 保留原有两角分组 |
| B 双侧短栏 | 两端集中显示资源与操作，中间单独显示楼层，露出更多地形与顶部裂隙 | 底部合并。小屏横向和超宽画面移到左侧，避开本例底部支线 |
| C 无框视野 | 暗部淡入背景，取消固定底板 | 左右两角直接放置图标 |

建议优先试 B，留意中央楼层是否仍过重。全部候选待评审。后续若选定，需单独评估其他种子、不同开门进度、战斗只读地图、极端数值与控制区覆盖，再决定正式组件和工坊如何复用配置。

## 复现与核对

在项目根目录执行 `node tools/stage-art-review.cjs`，再运行 `node output/designs/ui/terrace-interface/serve.cjs`。保持终端运行，在另一个终端从相同目录依次运行 `node output/designs/ui/terrace-interface/capture.cjs` 与 `node output/designs/ui/terrace-interface/review.cjs`。打开 `origin.txt` 所列本机地址的 `/review.html`。比较页提供五个视图，按住空格可还原参考。实机入口使用临时进度，数字键 0、1、2、3 切换现行版和三个候选。

试配数据在 `design.json`，图标和底板绘制见 `surfaces.js`。预览脚本 `preview.js` 只在独立页面装载，复用 Web Desktop 场景里的 `ExpeditionBar.ts`、`ParchmentOnionMap.ts`、`TerraceBoard.ts` 和 `TerraceControls.ts`。来自 `assets/config/presentation/terrace.json` 的默认样式和地图模型仍是正式数据来源。检查图及报告只写入 `output/`。

Web Desktop 种子 17 下对照 70 个节点、73 条连接、各门状态、镜头与导出存档。核对 1440 × 900 的 67%、100%、150% 及图例和 844 × 390 的横屏模拟。三套布局均通过鼠标和触控模拟的缩放、全图、定位和图例开闭。静态对照使用系统减少动态效果。另在开启动效的 B 版切换窗口，选择起点旁的问号节点后进入奖励阶段。尚无实体手机验收。

工坊配置检查通过。三组地图和资源测试共 21 项，17 项通过。4 项宝箱投放断言与现行配置不一致。`assets/config/gameplay/extraction.json` 为普通宝箱 15%、遗物宝箱 4%，`tests/extraction-onion-map.test.cjs` 仍按 10% 和 5% 等旧预期核对。本轮未调整规则、配置或这些断言。
