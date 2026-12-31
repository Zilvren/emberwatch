# The end · 魔术师四面骰材质评审

## 正式版 · 2026-12-31

选用 L2 暖浅金，战斗骰、起始遗物与手牌同步接入。对 A65 受光面降低 12%，在深色侧面逐步减小调整量。保留红黑实心刻印、预留暗槽和四花齐亮。旧版与其他候选继续保留在独立对照中。

- `material/finishes.json` 的 `approved` 为 L2。生成器和单独烘焙遗物的入口共用此配置及 `material/finish.js`。项目根目录运行 `node tools/author-magician-readout.cjs --die-only` 更新四张贴图，保留战斗图集的筹码与赌单。常规构建不重新烘焙。
- `MagicianReadoutModel.ts` 计算位置和落定过渡，`BattleDiePose.ts` 的停稳时点与之共用。`MagicianReadout.ts` 在回弹时跟随正面的角度和位置过渡，停稳时开始使用常态节点。若补掷结果与当令不同，利用末段转回当令面。工坊的「战斗骰与能量球中心距离」沿用 `battle-hud.magician.buttonOffset` 键，默认 94。展开时横移仅用于保留左侧空间。
- 完成 Web Desktop 构建并准备好评审目录后，运行 `node output/designs/ui/magician-readout/material/serve.cjs --native`，另开终端执行 `node output/designs/ui/magician-readout/material/capture.cjs --native` 与 `node tools/qa/battle-die-landing.cjs`。此入口使用内存测试进度，加载正式导出资源。见[实机记录](../../../art-validation.md#die-l2)。
- 正式版画面和验证记录归档在 `viking://~/resources/projects/the-end/designs/ui/magician-readout/material/native/`。落定修复的[实机对照](../../../art-validation.md#die-steady)归档在同级的 `steady/` 目录。

## 历史材质试配

2026-12-31 · 独立试配。候选材质共用原生 R3 网格、直棱、实心刻印、四花齐亮与折叠动作。没有改动战斗规则。三处同时核对战斗骰、起始遗物、手牌分隔处的骰面。

| 方案 | 面与边缘 |
| --- | --- |
| 0 | 评审时的缎面浅金 |
| A | 暖金面和浅金边 |
| B | 暖象牙白面和浅金边 |
| C | 象牙白面和海青边 |
| AB | 浅金、象牙白各半 |
| A65 | 浅金 65%、象牙白 35% |

AB 与 A65 只混合受光后的骰面底色，包边、深黑和深红刻印、暗槽与发光动画共用同一套参数。混合在片元着色阶段执行，不给整张场景或发光贴图叠色。较深的外轮廓、成组亮暗面和顺着表面的笔触与顶栏物件呼应。暖白发光时保留印槽边缘，兼顾小尺寸辨识。

## 2026-12-31 · 暖浅金亮度对照

保留 A65 的 65% 浅金与 35% 象牙白。L1、L2、L3 的受光面分别降低 6%、12%、18%，暗面按明度渐减调整量，保证侧面的红黑刻印仍能辨认。降亮在刻印着色和发光之前完成。数字是受光面材质参数，同一档位的所有像素不会等量变暗。

[战斗骰](../../../../../output/designs/ui/magician-readout/material/dim-battle.png) · [遗物和手牌](../../../../../output/designs/ui/magician-readout/material/dim-hand.png) · [L2 整屏](../../../../../output/designs/ui/magician-readout/material/L2-rest.png)

评审页的 `/?dim` 对照 A65 和三档亮度。已准备好前几轮数据时，增量烘焙和实机取图分别使用 `node bake.cjs L1 L2 L3` 与 `node capture.cjs L1 L2 L3`。本轮证据目录为 `exposure/`。

## 复现

从项目根目录执行 `node tools/stage-art-review.cjs`。进入 `output/designs/ui/magician-readout/material/`，运行 `node bake.cjs`，再运行 `node serve.cjs`。另开终端在同目录运行 `node capture.cjs`。打开 `origin.txt` 记录的地址，`/?middle` 比较 AB，`/?warm` 比较 A65。页面点击图片可试打，使用临时内存存档。

- 材质由 `finish.js` 提供，`bake.cjs` 复用 `tools/author-magician-readout.cjs` 和 `../die-atlas.cjs`。所有候选资源输出到各自的评审目录。
- `serve.cjs` 单独托管每组材质。游戏读取相同导出的 Web Desktop 包，仅切换战斗骰、全亮、手牌分隔件与遗物的四张贴图。对照样本固定当令黑桃，按原动画的呼吸低点、峰值、展开、全亮取图。
- 实机核对了原地拖动、开合、展开时结束回合自动合拢、原地抛骰及落定。核验了遗物与同花色手牌复用同一帧。战斗图集变化集中于 56 个骰子格，筹码、赌单图块和四份贴图的透明轮廓保持原样。

## 对照留档

[第一轮](../../../../../output/designs/ui/magician-readout/material/battle-compare.png) · [五五开](../../../../../output/designs/ui/magician-readout/material/center-battle.png) · [暖浅金](../../../../../output/designs/ui/magician-readout/material/warm-battle.png) · [遗物和手牌](../../../../../output/designs/ui/magician-readout/material/warm-hand.png) · [完整战斗](../../../../../output/designs/ui/magician-readout/material/A65-rest.png)

归档目录为 `viking://~/resources/projects/the-end/designs/ui/magician-readout/material/`。后两轮分别在 `warm-ivory/` 和 `warm-gold/`。
