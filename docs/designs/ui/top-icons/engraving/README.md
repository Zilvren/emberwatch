# The end · 战斗顶栏刻线试配

2026-12-30。候选画稿，独立评审，未写入正式图集。原有[顶栏四个入口](../README.md)的功能和顺序保留。画法参考手牌的象牙字、金属受光边及 04A 界面，试验减少物品颜色与高光后的小尺寸识别效果。此页仅记录试配，不改变现行美术规范。

[同倍率实机对照](../../../../../output/designs/ui/top-icons/engraving/compare.png)左侧使用 Web Desktop 截图，右侧是同一批原画的放大视图。首行使用当前游戏的彩绘图集。试稿按墨色密度逐步递进。

| 版本 | 观察点 |
|---|---|
| A 白描 | 观察剑身及卷轴路径能否借助留白呈现。 |
| B 浅刻 | 检查少量排线在卷毯和背包上的辨识度。 |
| C 深刻 | 对比亮面和暗面的分区，尤其是地图的视觉权重。 |
| D 混搭 | 按牌组、背包、地图、设置的顺序使用 A、C、A、C。 |

## 复核

在项目根目录执行 `node tools/stage-art-review.cjs`，从 `output/designs/ui/top-icons/` 目录下的脚本运行。内置 imagegen 生成的三张透明图集分别为 `quill.png`、`intaglio.png`、`woodcut.png`，存于 `output/designs/ui/top-icons/engraving/paint/`，可从下列归档的 `preview/` 取回。[提示词](../../../../../output/designs/ui/top-icons/engraving/paint/prompts.txt)按使用的顺序记录四张导航母稿。

启动 `node output/designs/ui/top-icons/serve.cjs --engraving`。在另一个终端执行 `node output/designs/ui/top-icons/capture.cjs --engraving`，再打开 `engraving/origin.txt` 中的本机地址。默认等比放大 25%，按 0、A、B、C、D 切换画法，1、2、3 切换原尺寸、放大 15%、放大 25%。试打只用页面内存中的临时存档，重新加载可重复观察。

`serve.cjs` 只在评审页加载 `sheets.js` 和 `live.js`。用真实按钮保留交互、牌组数字与悬停说明。基准为 `StatusBarBattle.ts` 与 `PlayerControls.ts`。在 1902 × 1080 检查五种画法、三种倍率，四组候选的 16 处悬停均能显示原说明，热区和读数位置不变。另在 844 × 390 横屏窗口检查边缘。对照页选 D 进入战斗后切换到 B 与 115%，点击牌组打开正常。未做手机真机和整局测试。

OpenViking 归档位于 `viking://~/resources/projects/the-end/designs/ui/top-icons/engraving/`。
