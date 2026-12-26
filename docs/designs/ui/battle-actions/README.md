# The end · 战斗操作区手绘试配

2026-12-24 · 美术候选，尚未定稿。正式游戏仍为 00。评审以定稿手牌的暗色阅读面、细金属边和战斗 04A 为准。亮金徽章、羽翼、分段宝石方案已撤下。

[实机并排](../../../../output/designs/ui/battle-actions/with-hand.png) · [控件放大](../../../../output/designs/ui/battle-actions/comparison.png) · [专项记录](../../../../output/designs/ui/battle-actions/checks.json)

| 方案 | 抽牌堆与弃牌堆 | 观察重点 |
| --- | --- | --- |
| [A 石阶](../../../../output/designs/ui/battle-actions/stairwell-full.png) | 向光走上台阶，沿旋梯向下 | 以光向和形状区分两堆，色彩最克制 |
| [B 林门](../../../../output/designs/ui/battle-actions/threshold-full.png) | 石门外的林径，树荫下的深井 | 在两条方向相反的石阶里引入星辉高台的植被，缩小时看门洞和旋梯是否仍清楚 |
| [C 湖月](../../../../output/designs/ui/battle-actions/lakeside-full.png) | 晨光林地，月下湖面 | 冷暖和明暗对照更明显，进出方向主要靠位置和名称辨认 |

牌堆的数量始终由文字准确表示。三张起显示三层，两张和一张按实显示，空堆压暗并保留查看入口。能量火焰随余量减弱，零点转灰，数字始终可读。结束回合使用切角石面，静置、悬停、按压、禁用沿用原按钮的状态。比较时先看手牌旁的实机尺寸，再看局部放大。手机按横屏评审。

## 复现

- 已有 Web Desktop 构建时，运行 `node docs/designs/ui/battle-actions/preview.cjs`，访问本机 `http://127.0.0.1:7464/play.html`。按 0、1、2、3 切换现行版和 A、B、C。按 H 收起或展开选择条，触屏点顶部中央也能唤回。预览使用独立的无存档战斗。
- 运行 `node docs/designs/ui/battle-actions/preview.cjs --capture` 可用独立端口复核操作并生成实机图。[评审页](index.html)可切换各套的开局、出牌、用尽体力、下一回合及模拟横屏，按住可看原版。
- 试稿和检查产物统一放在 `output/designs/ui/battle-actions/`。新工作区从 `viking://~/resources/projects/the-end/designs/ui/battle-actions/` 取回 `stairwell.png`、`threshold.png` 和 `lakeside.png` 后再运行。原图按 [art.js](art.js) 的像素范围直接取帧。
- [live.js](live.js) 只操作预览场景。对应正式实现为 `assets/game/presentation/ui/BattleControls.ts` 与 `assets/game/presentation/primitives/DeckStackGraphic.ts`。手牌、音效、战斗规则和存档保持原样。
