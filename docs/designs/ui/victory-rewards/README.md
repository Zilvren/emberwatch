# The end · 战斗胜利与奖励

## 战利品领取栏与 A5 选牌 · 2026-12-28

**The end · 已选 A 细线清单和 A5 暗幕柔焦，正式游戏已接入。** [正式实机](../../../../output/designs/ui/victory-rewards/claim/live/loot.mp4) · [领取栏](../../../../output/designs/ui/victory-rewards/claim/live/A-initial.jpg) · [行内悬停](../../../../output/designs/ui/victory-rewards/claim/live/A-list-hover.jpg) · [剩余一项](../../../../output/designs/ui/victory-rewards/claim/live/A-remaining.jpg) · [操作复核](../../../../output/designs/ui/victory-rewards/claim/live/checks.json)

选稿留档 [同尺寸对照](../../../../output/designs/ui/victory-rewards/claim/choices.jpg) · [同步录像](../../../../output/designs/ui/victory-rewards/claim/comparison.mp4) · [A5 选中](../../../../output/designs/ui/victory-rewards/claim/A-selected.jpg)

普通物资沿用获胜自动入账。列表只列还未处理的奖励，战斗牌和物资卡可任意先后领取。「返回」保留当前选择，换另一项时清除选中位置。收起后仍能查看牌组和背包。「略过」和「继续」均直接回地图。点击当前节点可重新打开剩余清单，两组顺序、候选和已领进度随存档保留。成功移动或离开本层后失效。原生界面见 `assets/game/presentation/cards/VictoryScreen.ts`、`VictoryControls.ts` 和 `ui/UiActionRouter.ts`。工坊与游戏共用 `motion.victory`、`theme.layers.Victory`、`texts.groups.Victory`。

2026-12-28 · 当前版本已撤掉放弃确认。`ExplorationRules.ts` 和 `RewardRules.ts` 保管待领内容。`ExtractionMapViewModel.ts` 开放当前节点操作，`ExtractionMapState.ts` 在移动校验通过后清除暂存。`MapSaveValidation.ts` 和 `SaveValidation.ts` 检查来源、当前地点、候选合法性和发放标记。复核 [返回地图](../../../../output/designs/ui/victory-rewards/claim/live/A-map-2.jpg) · [仅剩一项](../../../../output/designs/ui/victory-rewards/claim/live/A-resume-1.jpg) · [操作记录](../../../../output/designs/ui/victory-rewards/claim/live/checks.json)。

| 试稿 | 领取方式 |
| --- | --- |
| [A 细线清单](../../../../output/designs/ui/victory-rewards/claim/A.mp4) | 文字与图标左右对齐，以细线划分行 |
| [B 窄幅双签](../../../../output/designs/ui/victory-rewards/claim/B.mp4) | 低对比的窄底色标明点击范围 |
| [C 左右并列](../../../../output/designs/ui/victory-rewards/claim/C.mp4) | 图标与名称上下排，两项并列，单项居中 |

三版都从同一局最后一击开始。A 直接使用正式游戏的领取栏。`claim/claim.js` 仅为 B、C 和原始对照版调整布局。正式领取栏的行距、入场和图标响应在 `motion.victory` 调整，细线、说明及悬停底色在 `theme.layers.Victory` 调整。试打关闭存档。以下命令在已有 Web Desktop 导出下运行，需 Chrome 和 FFmpeg。

```powershell
$env:VICTORY_REVIEW='claim'
node tools/stage-art-review.cjs
node output/designs/ui/victory-rewards/record.cjs A B C base
node output/designs/ui/victory-rewards/board.cjs
node output/designs/ui/victory-rewards/claim/check.cjs A At base
node output/designs/ui/victory-rewards/serve.cjs 7504
```

[交互检查](../../../../output/designs/ui/victory-rewards/claim/checks.json) · [时间点](../../../../output/designs/ui/victory-rewards/claim/timing.json)。下方保留历史试稿，当时的标题局部亮斑来自画在标题纹理上的金色径向渐变，纹理边界裁出了直边。当前代码已删除这一层。

## A4、A5、A6 压暗与悬停 · 2026-12-28 · 试稿

[三版同屏](../../../../output/designs/ui/victory-rewards/contrast/comparison.mp4) · [原 A](../../../../output/designs/ui/victory-rewards/contrast/base.mp4) · [A4 暗幕](../../../../output/designs/ui/victory-rewards/contrast/A4.mp4) · [A5 暗幕柔焦](../../../../output/designs/ui/victory-rewards/contrast/A5.mp4) · [A6 深度聚焦](../../../../output/designs/ui/victory-rewards/contrast/A6.mp4)

A4 使用 75% 幕层，不模糊。A5 使用 70% 幕层和轻度模糊。A6 使用 80% 幕层和中度模糊。百分比为底色幕层的不透明度，三版均沿用原 A 的标题、卡牌和导航，无附加光效。参数放在 `contrast/study.json`。在 `trial.js` 中读取原生卡牌的悬停和选择状态。悬停时放大、上移，未悬停的两张轻微压暗。单击选牌，确认才领取。

在根目录设置 `$env:VICTORY_REVIEW='contrast'` 后执行下方脚本，服务端口使用 7503。录屏使用相同时间点的聚焦序列，另用鼠标核对移入、移出和保持选择，用模拟横屏触控核对领取或略过及收起与返回。证据见[流程验证](../../../../output/designs/ui/victory-rewards/contrast/checks.json)。本轮未替换正式游戏。

## A 版背景模糊对照 · 2026-12-28

[三档同屏](../../../../output/designs/ui/victory-rewards/focus/comparison.mp4) · [原 A](../../../../output/designs/ui/victory-rewards/focus/base.mp4) · [A1 轻度](../../../../output/designs/ui/victory-rewards/focus/A1.mp4) · [A2 中度](../../../../output/designs/ui/victory-rewards/focus/A2.mp4) · [A3 深度](../../../../output/designs/ui/victory-rewards/focus/A3.mp4)

仅改变模糊半径，不新增光照。三版继承原 A 的明暗、布局和动画。`focus/focus.js` 将战场背景和原有微风送入离屏相机，分水平和垂直两次采样。卡牌、标题和导航由主相机绘制。收起时恢复清晰场景，离开奖励时释放离屏纹理和相机。当前为独立试稿，未替换正式游戏。

复核时设置 `$env:VICTORY_REVIEW='focus'`，执行下方命令，最后将端口改为 7502。录制和检查输出到 `output/designs/ui/victory-rewards/focus/`。重看首轮时清空该环境变量。

## 首轮对照

2026-12-28 · A 金线落定精简试稿。保留标题、两侧细金线和并排陈列，移除标题上下的装饰星、光点、入场金屑和物资图标及数字。标题线和按钮不再加装饰菱形。选中牌下方只留细金线。[实机画面](../../../../output/designs/ui/victory-rewards/A-offer.jpg) · [选中状态](../../../../output/designs/ui/victory-rewards/A-selected.jpg)。B、C 供对照，正式游戏未替换。

以当前手牌和 B 版回合题签为参照，奖励卡沿用原生卡牌组件。入口为 `assets/game/presentation/GameDirector.ts` 和 `assets/game/presentation/cards/RewardScreenPresenter.ts`。

[三版同屏](../../../../output/designs/ui/victory-rewards/comparison.mp4) · [00 原版](../../../../output/designs/ui/victory-rewards/base.mp4) · [A 金线落定](../../../../output/designs/ui/victory-rewards/A.mp4) · [B 月桂展牌](../../../../output/designs/ui/victory-rewards/B.mp4) · [C 方碑侧栏](../../../../output/designs/ui/victory-rewards/C.mp4)

普通胜利去掉击败与领取流水文字、地点行、操作教学及「查看物资卡」。A 版不显示自动入账提示，物资结算规则保持不变。确认或略过战斗牌后，若有物资卡则按原规则继续展示。右上角可查看本趟战斗牌组和物资背包。背包数字读取常规背包负重。关闭只收起选牌层，点「返回奖励」恢复原选择，略过是独立操作。

`fixture.cjs` 在关闭存档的临时环境将玩家放在林间空地相邻节点，使用既有规则和出牌策略推进至最后一击。进入试打后自动打出《打击》，查询参数加 `manual=1` 可自己出牌。称号、金饰、发牌和导航只在本次战斗试配。卡牌选择和物资收取使用原生游戏命令。三版演出共用相同战斗状态和掉落，`study.json` 管理选项，`trial.js` 操作 Cocos 节点，`ornaments.js` 生成装饰纹理。

在已有最新 Web Desktop 导出的项目根目录执行以下命令。录制需 Chrome 和 FFmpeg，可用环境变量 `FFMPEG_PATH` 指定后者。

```powershell
node tools/stage-art-review.cjs
node output/designs/ui/victory-rewards/record.cjs
node output/designs/ui/victory-rewards/board.cjs
node output/designs/ui/victory-rewards/check.cjs
node output/designs/ui/victory-rewards/serve.cjs 7501
```

[交互检查](../../../../output/designs/ui/victory-rewards/all-checks.json) · [录制时间点](../../../../output/designs/ui/victory-rewards/timing.json)。验证范围为当前林间空地的三张战斗牌和一张物资卡。实体手机、其他掉落组合及正式存档恢复未验收。
