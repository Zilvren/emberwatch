# The end · 结束回合按钮试配

2026-12-27 · 用户最终选择 **02 弧形金托**，已接入。适用 [BattleScreen](../../../../assets/prefabs/screens/BattleScreen.prefab) 的 `end-turn` 按钮。正式界面显示「结束回合」，没有额外的玩家动作。

## 正式复核

先运行 `npm run build:web`，然后执行 `node docs/designs/ui/end-turn/capture.cjs --native` 和 `node docs/designs/ui/end-turn/board.cjs --native`。使用未注入试配脚本的 Web Desktop 导出，记录到 `output/designs/ui/end-turn/arc/`。见 [02 实机验证](../../art-validation.md#turn-arc)。

## 试配留档

先看[同一战斗中的三个轮廓](../../../../output/designs/ui/end-turn/battle.png)，再看[四版五种状态](../../../../output/designs/ui/end-turn/states.png)和[横屏](../../../../output/designs/ui/end-turn/landscape.png)。首轮截图中的 00 是改版前的原稿。重新打开评审页时，00 为当前正式版本。用顶部按钮切换 00、单向切角 01、弧形金托 02 和双线横牌 03。01 右端指向下一步，02 用弧面与下托提示能按下，03 的切角和边线最接近手牌。三版同用中性石墨灰和旧金属，保留「结束回合」四字。

复核时对照过[《杀戮尖塔 2》](https://store.steampowered.com/app/2868840/Slay_the_Spire_2/)的右侧操作位置、[《怪物火车 2》](https://store.steampowered.com/app/2742830/Monster_Train_2/)的弧面轮廓与[《口袋传奇》](https://store.steampowered.com/app/3129790/)的横排中文按钮。只参考操作层级。底图和标签均使用本项目的美术与字体。

## 本地复核

1. 在项目根目录运行 `npm run build:web`。从项目归档 `viking://~/resources/projects/the-end/designs/ui/end-turn/end-turn-surfaces.png` 取回无字图集，放入 `output/designs/ui/end-turn/`。本机已有时沿用。
2. 运行 `node docs/designs/ui/end-turn/preview.cjs 7476` 后打开 [试用页](http://127.0.0.1:7476/)。地址可带 `?variant=01` 等编号。脚本通过 `tools/stage-art-review.cjs` 复制到 `output` 运行。试配仅使用回环地址，种子 17，关闭存档。
3. 运行 `node docs/designs/ui/end-turn/capture.cjs` 和 `node docs/designs/ui/end-turn/board.cjs`。首个脚本记录真实战斗、鼠标与横屏模拟。焦点用现有控件接口设置，禁用通过控件的预览状态复核。后者只排版原生截图。
4. 评审沿用 [ButtonPresentation](../../../../assets/game/presentation/ui/ButtonPresentation.ts) 的按压、移出取消和聚焦流程。共用按钮不读取职业、体力与花色。没有以体力归零作为结束回合提示条件。评审脚本不写入正式游戏或工坊配置。

单向轮廓与双线边框组合稿仅留档。要重现时，将归档的 `arc/double-edge.png` 放在 `output/designs/ui/end-turn/hybrid/`，在评审页打开 `/edge.html?variant=C`，或在两个评审命令后追加 `--edge`。

## 归档与复现

选稿记录见 [验收记录](../../art-validation.md#turn-review)。内置 imagegen 的[生成提示](../../../../output/designs/ui/end-turn/prompt.md)只使用手牌模板作为材质参照。图集里的三种轮廓都未写字，中文仍由游戏渲染。
