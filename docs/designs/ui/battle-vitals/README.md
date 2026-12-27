# The end · 战斗生命条与状态图标

2026-12-27。用户先选用 C2，已接入当前 Web Desktop 游戏。主角和怪物共用无框细血线。确认的交互与造型见[美术规范](../../art-bible.md#战斗与其他界面)。角色和怪物本身仍使用当前资产。

## 当前效果

[正式战斗](../../../../output/playwright/battle-vitals/desk-wounded.png)中，怪物名与生命同排，护盾在红线左边。状态从左向右排列。虚弱用断剑，易伤用裂盾，减伤用双重折线。鼠标悬停、手柄聚焦或触屏按住时给出说明。固有能力仍在怪物的意图说明中。

[正式版复核](../../../../output/playwright/battle-vitals/native.json)使用关闭存档的测试遭遇。测试给本场临时加入已有卡牌，调用游戏自己的出牌和结束回合逻辑，检查真实生命、格挡、护甲、减伤、虚弱和易伤。截图中的手牌与状态组合仅用于复核。没有改动正式牌组、敌人或奖励池。

## 原生接入与复核

- `assets/game/presentation/ui/BattleVitalModel.ts` 读取战斗状态。`BattleVitals.ts` 管理生命条、数值、图标和提示。`TideBattleLayout.ts` 复用原有角色挂点。`UIProgress.ts` 裁切填充。
- `assets/config/presentation/battle-hud.json` 管理布局与切片。颜色在 `theme.json` 的 `BattleControls` 中。提示在 `assets/config/text/texts.json` 的 `BattleVitals` 组。内容工坊「资源 → 战斗界面」与「全部配置」共用同一份布局。
- 重新制图用 `node tools/author-battle-hud.cjs --vitals-only`。只导入 C2 对应切片。正式游戏使用现有图集，无浏览器绘图依赖。
- 构建后执行 `node tools/qa/battle-vitals.cjs`。原生界面的测试只借用此目录的测试出牌顺序。不会加载试配用的绘图或控件脚本。

## 选稿留档

[原版与 A、B、C](../../../../output/designs/ui/battle-vitals/comparison.png)保留了原试配的同一帧。用户选择 C 的轻量布局，要求去掉无必要的边框和弱化效果图标的圆圈。第二轮比较 [C、C1、C2、C3](../../../../output/designs/ui/battle-vitals/refined.png)。C1 移除金属与端头，C2 收细血线并靠左排列状态，C3 将护盾移到状态行。

`node docs/designs/ui/battle-vitals/serve.cjs 7483` 启动独立试配。默认使用当前导出，也可用 `VITALS_WEB_DIR` 指向当次的旧导出。00 代表被加载的原生构建，历史原版以留档截图为准。运行同目录下的 `capture.cjs` 和 `board.cjs` 可生成对照，临时文件统一写入 `output/designs/ui/battle-vitals/`。
