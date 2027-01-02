# The end · 星辉高台节点重绘评审

2027-01-01 · E、F、G 与混搭是候选方案，尚未选稿。青石横栏、地图规则、正式图集、内容工坊与存档保持原样。

[全套与 32 像素对照](../../../../output/designs/ui/terrace-signs/forms-catalog.png) · [同机位局部](../../../../output/designs/ui/terrace-signs/forms-pair.png) · [混搭开局](../../../../output/designs/ui/terrace-signs/mix-route.png) · [混搭中心高台](../../../../output/designs/ui/terrace-signs/mix-clear.png) · [混搭全揭示](../../../../output/designs/ui/terrace-signs/mix-all.png) · [生成提示](../../../../output/designs/ui/terrace-signs/forms-prompts.md)

本轮从物件轮廓重新构思。只从牌组、背包、抽牌堆、弃牌堆和能量球提取材质及明暗，排除状态图标和攻击意图。保留匿名空心环、金色指针、连续迷雾、虚线路线及原触点。候选不套用旧节点的冷色乘色。制图时从每张透明图集读取独立的轮廓边界，等比缩小，沿用战斗导航的 `outline.js` 轻描边。图例和地图同步切换。

| 用途 | E 行旅装备 | F 荒野兽迹 | G 迷宫机关 |
| --- | --- | --- | --- |
| 当前位置 | 旗帜 | 马棋 | 纸鹤 |
| 普通战斗、精英、首领 | 斧盾、钉锤、裂冠 | 兽爪、红狼、金龙 | 贯靶、陷阱、堡垒 |
| 普通箱、休息、未知 | 行包、帐篷、封信 | 食篮、铺盖、眼蛾 | 卷册、煮锅、占卜球 |
| 裂隙、区域锁、出发点 | 撕隙、路障、旅靴 | 漩涡、铁链、路标 | 浮阶、铁闸、提灯 |
| 遗物箱开合 | 圆匣 | 贝壳 | 典籍 |

混搭可逐个选择。处于同一类的遗物箱开合联动。E 的旗帜和裂冠、F 的兽爪和红狼、G 的占卜球构成默认混搭。红狼仅表达精英，可能让玩家预期特定敌人。该含义仍待评审。

## 2027-01-01 · 整体设计复盘，待评审

用户反馈整套缺少统一的设计哲学。上轮混搭留作比较，暂不推荐整套采用。当前游戏的正式选稿不变。

建议从玩家做路线选择时已经知道的信息出发。战斗等级、可交互地点和导航各自有固定的表达方式。地形、光向和材质承接星辉高台与手牌界面，图标只表达节点能保证的用途，避免暗示具体敌人、掉落或事件内容。当前图例仍称古石匣、遗物宝箱与营火，造型与名称应相互印证。

下一轮可试同一俯视角的微缩地标。普通战斗、精英和首领沿用同类战旗，从单杆、双杆到有横梁的主旗。旗仅作验证例子，未选定。古石匣与遗物宝箱共用容器结构，锁扣区分类别，开合表达领取状态。当前位置独立于地点，可走提示沿用金环，区域价值沿用雾色。删掉文字、缩到 32 像素、去色后，先看玩家能否归类，再看能否分出等级和一次性资源的状态。只用牌组、背包、抽弃牌堆和能量球做战斗 UI 画法参照。

复核 `TerraceControls.ts`、`TerraceBoard.ts`、`assets/config/gameplay/extraction.json` 与 `docs/designs/art-bible.md`。本次只记录评审，未制作新图或改动运行时。

## 验证与复现

脚本源在 `docs/designs/ui/terrace-signs/`。原生入口为 `assets/game/presentation/map/TerraceBoard.ts` 与 `TerraceControls.ts`。在项目根目录运行 `node tools/stage-art-review.cjs`。下列命令从 `output/designs/ui/terrace-signs/` 运行。需要现有 Web Desktop 导出及同目录的 [map-E.png](../../../../output/designs/ui/terrace-signs/map-E.png)、[map-F.png](../../../../output/designs/ui/terrace-signs/map-F.png)、[map-G.png](../../../../output/designs/ui/terrace-signs/map-G.png)。

1. `node regions.cjs` 读取透明范围。再执行 `node serve.cjs --forms`，保持该本地服务运行。
2. 在另一终端依次运行 `node finish.cjs --forms`、`node capture.cjs --forms`、`node review.cjs --forms` 和 `node mix.cjs`。
3. 访问 `forms-origin.txt` 内地址下的 `/signs/index.html`。点击节点可更换混搭，试用页按 0–4 切换现行版、三套候选和混搭。

Web Desktop 种子 17 的正常开局与独立全揭示样本共检查 28 个视图，含图例、放大、窄窗和模拟手机横屏。全揭示样本通过游戏领取流程打开一个遗物容器，再返回相邻地点以便同时展示开合状态。另查混搭五种视图。相同机位下节点、连线、相机和触点一致。切换预览不写用户存档，未检查手机真机。[原生记录](../../../../output/designs/ui/terrace-signs/forms-report.json) · [混搭](../../../../output/designs/ui/terrace-signs/mix-report.json) · [图集裁区](../../../../output/designs/ui/terrace-signs/forms-regions.json)
