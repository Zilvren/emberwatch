# The end · 卡牌悬停说明

2026-12-30。用户选定 A「每条独立，上下分开」，已接入正式 Pink/Cocos 界面。选稿、技术检查和玩家对最终实机的反馈分别记录。

## 复核目标

- 对照[同一张《顺风一击》的前后画面](../../../../output/verification/tooltip-review/compare.png)。观察标题、当次状态和释义的层级。两幅图来自不同时间的导出，文案沿用各自当时的内容表。
- 玩家在战斗中悬停《顺风一击》时，“当令”和“重复生效”上下分开。“本次额外生效 1 次”只跟随第二条。单独查看《防御》时只有“格挡”，没有上张牌的状态残留。
- 《双面魔镜＋》已打出且当前花色与《趁势搅局》相同时，检查“当令、重复生效、虚弱、骰子前进”。[四条实机图](../../../../output/verification/tooltip-review/long.png)应完整显示牌面和四条释义。两侧有空间时朝中间展开，留出能量和结束回合的位置。
- 牌组与抽牌堆复用相同的文字与底板。四面骰遗物沿用自己的即时触发，职业标记和当前骰面分别占位。移到手牌时先清空遗物说明，按手牌的停留时间重新计时。
- 2026-12-30 已确认延时 B 档。卡牌立即抬起，停在同一张牌上达到 `motion.cards.tooltipDelay` 后，A 版说明开始淡入。默认等待 0.3 秒，快速扫过不弹出，换牌重新计时。`native.cjs` 记录等待和触发时刻，`shared.cjs` 检查遗物与卡牌的切换。

## 复现

先执行 `npm run build:web`。在项目根目录执行下列命令，服务器只在本机提供导出和临时存档。普通游玩不依赖这些脚本。

```powershell
node tools/stage-art-review.cjs
node output/designs/ui/tooltip-review/serve.cjs --native
```

在打印的地址打开 `hand.html?save=on`，指向左起第二张牌。把页面名改成 `long` 可检查最右侧的四条说明。`single` 检查单条，`edges` 检查满手最左与最右。页面存档仅存在于当前页面内存。另开终端执行下列检查。

```powershell
node output/designs/ui/tooltip-review/native.cjs
node output/designs/ui/tooltip-review/shared.cjs
node --test tests/card-tooltip-layout.test.cjs
```

`native.cjs` 通过真实鼠标移动检查触发、淡入、显示、移出和边缘放置，读取 Cocos 字形纹理及每条说明的包围盒。`shared.cjs` 从战斗点进牌组和抽牌堆，检查遗物与手牌间切换。两者将截图与记录写入 `output/verification/tooltip-review/`。历史试配脚本 `trial.js` 只用于回看最初的暗石排版，正式检查使用 `--native`，不加载试配脚本。

## 维护入口

`assets/game/presentation/cards/CardHoverTooltip.ts` 处理触发、收起、层级与整体布局，`CardTooltipBox.ts` 通过原生标签实测文字高度并绘制独立底板，`CardTooltipLayout.ts` 提供断行、标题布局、适配及位置计算。说明内容由各调用者提供。底纹取自手牌已有纸面贴图，通过 `GameDirector.ts` 传入。工坊和游戏从 `assets/config/presentation/motion.json` 的 `cards` 与 `theme.json` 的 `layers.CardHoverTooltip` 读取设置，详见[工坊说明](../../../card-editor-design.md)。

OpenViking 目录为 `viking://~/resources/projects/the-end/designs/ui/tooltip-review/`。选稿存于 `directions/`，实机截图及检查结果存于 `native/`。
