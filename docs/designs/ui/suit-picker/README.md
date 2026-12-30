# The end · 魔术师手持花色牌

2026-12-29 · B「翻卷纸片」已由玩家选定，已接入 Pink/Cocos 主战斗与内容工坊。视觉口径见[全项目美术规范](../../art-bible.md)。

## 交互

- 回拨只展示规则允许且已亮的其他花色。可以点「不回拨」或返回，即使只剩一个目的地也可以跳过。没有合法目的地时直接完成。
- 自选染色时先点一张花色牌，再在原手牌点目标。如果花色已由规则指定，直接选择目标。保留也在原手牌点选。`HandChoiceModel.ts` 和 `HandTargetPicker.ts` 使用卡牌实例区分同名牌，不可选的牌压暗，连续选两张时第一张不可重复选择。
- 只有实际改变花色的手牌播放 [A2 顺势流染](../dye-effects/README.md)。按规则新抽到的牌先飞入手中。牌面反馈不影响下一次选择。
- 2026-12-30 确认并实装。主动出牌后，在前进选花色、染色选花色和染色选目标阶段均可点右下「取消」，也可按 Esc 或手柄返回。整张牌回到原手牌位置，退回实际支付的体力并撤回本次已产生的伤害、抽牌、格挡、染色和其他状态。升级版选完第一张后依然可以整次撤回。全部选完、无须选择而自动结算、主动押注、回拨和保留都不能借此撤回上一张牌。

- 2026-12-30 已修复撤回时补牌跳变。`SuitConsole.ts` 先撤回，再由 `SuitPicker.ts` 让临时花色牌退场。`HandPresentation.ts` 按实例复用原牌，读档停在选择中时，在屏幕外预备正等待结算的牌面。整叠沿 `HandExchange.ts` 共同展开，已摊开时沿用普通手牌让位曲线。手牌恢复时长继续读 `battle-hud.magician.pickerRestoreTime`，让位时长继续读 `motion.flight.reflowTime`。不改变出牌、存档或退款规则。
- `SuitConsole.ts` 通过 `ChoiceControls.ts` 共用取消按钮。`GameDirector.ts` 交给 `GameSession.ts` 的 `cancel-suit-play` 命令，由 `SurvivalGame.ts` 恢复战斗并重新保存。`state/SuitPlayCheckpoint.ts` 只允许同一手动出牌仍在等待前进或染色时撤回。存档的可选字段 `pendingSuitPlay` 仅随未完成的选择保存，包含原战斗、生命、随机状态、发号计数和出牌实例。`SaveValidation.ts` 校验对应关系。旧存档缺少这份记录时仍能完成原选择，不推算先前状态。验证用 `node tools/qa/magician-choices.cjs --cancel` 与 `--cancel --touch`。实机证据位于 `viking://~/resources/projects/the-end/designs/ui/suit-picker/withdraw/`。

- 点血条下的筹码或余额，普通战斗牌先收成左下一叠，临时花色牌随后从手牌位置扇开。选一张单押，选两张双押。再点选中的牌即可收回。至多选两张，按「押注」才提交全部余额。取消或 Esc 保留余额。已有赌单时沿用原花色跟押。
- 2026-12-29 用户确认。《高额赌局》和《孤注一掷》只增强下一次开奖的返还，先出牌或先押注都生效。无须再选一次花色。双押也能享受加成。改运在未押中时自动补掷，不进入选牌或确认界面。
- 自选前进只发能去的花色，点一张立即前进。只剩一个合法花色时自动前进，四种都亮后可选四张中的任意一张开启下一轮。前进不会开奖。
- 临时牌复用 `HandPresentation.cardTemplate`、普通手牌位置和扇形。牌框、纸面、中央四面骰和牌名保留，隐藏能量球、帘布、帘影与战斗规则行。插画采用深蓝与酒红绸纹底，金色和朱红纸片的卷边露出浅色背面。选中时抬起整张牌，牌名下标记筹码。两张相交时后选牌最上，取消选择后仍然按原来的槽位排列。
- 键盘 1 到 4 对应从左到右可见的牌。左右方向键和空格也可选择，回车提交押注。触控直接点牌。手柄使用游戏已有的焦点导航。选牌前后牌区保持原有顺序，只有实际打出的战斗牌和正常规则效果会改变牌区。

## 项目入口

- 插画源文件为 [suit-choice-paper.png](../../../../art-source/ashen-labyrinth/interface/suit-choice-paper.png)。`print-sprite.js` 用真正的纸片轮廓对齐四格，`hand-ink.js` 复用绸纹底，`ink.js` 提供界面绘制。单独运行 `node tools/author-suit-picker.cjs` 生成 `assets/resources/art/suit-selection.png`。每种花色仅保存一幅插画。常规构建不生成图像。
- `assets/game/presentation/cards/CardViewModel.ts` 与 `CardPresentation.ts` 生成展示用牌面。临时牌不注册为战斗卡，不进入卡池、存档或抽弃牌堆。`HandPresentation.ts` 与 `HandExchange.ts` 负责原牌收放、对齐与恢复。
- `assets/game/presentation/ui/SuitPickerModel.ts` 只读取游戏允许的选项，维护未提交的选择。`SuitConsole.ts` 路由选择，`SuitPicker.ts` 负责展示、输入和图层顺序。`MagicianArt.ts` 切片。押注预览与结算共用 `assets/game/core/queries/SuitQueries.ts` 的计算。
- 工坊「美术资源 → 战斗界面 → 魔术师 · 押注与前进选牌」可检查卡面和编辑收拢、扇开、叠放、抬起与复位参数。与游戏共用 `assets/config/presentation/battle-hud.json`、`motion.json`、`theme.json` 及对应模板。切片信息只读。

## 复核与证据

项目根目录执行 `npm run build:web` 后运行 `node tools/qa/suit-picker.cjs --serve`。服务输出独立的实机试打地址。刷新重置测试局，正式存档不受影响。检查脚本与 `fixture.cjs` 只提供样例战局，实际操作和画面使用导出版本身。历史构图试稿需要相应的旧导出，不能作为当前游戏入口。

| 项目 | 本轮结果 |
| --- | --- |
| `node --test tests/suit-picker.test.cjs` | 核查单押、双押、反选、预估返还、选中顺序与复位 |
| `node tools/qa/suit-picker.cjs` | 同牌数的两张、三张和四张手牌四角坐标一致。分别先选黑桃与方片，在同一重叠处点选，两次都收回上层牌。另查十张牌、空手、跟押、满轮和取消 |
| `node tools/qa/suit-picker.cjs --touch` | 横屏触控模拟通过。未做实体手机验收 |
| `node tools/qa/suit-picker.cjs --capture` | 录制从筹码入口开始的双押、恢复原手牌、拖出《起手拨骰》及保留赌单的花色前进 |
| `npm run check:workshop` 和 `npm run test:workshop` | 表、图集、旧草稿参数、编辑保存与原生回读通过 |

本轮本机证据在 `output/verification/suit-paper/`。试配保存在 `output/designs/ui/suit-picker/prints/`。正式原画、三版对照、截图及录屏已回读核验，归档在 `viking://~/resources/projects/the-end/designs/ui/suit-picker/paper/`。原象牙牌、中央面板、未定稿的筹码和墨迹仅供历史比较。
