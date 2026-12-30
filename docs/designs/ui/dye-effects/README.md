# The end · 魔术师手牌染色

2026-12-29 用户选定 A2「顺势流染」，已接入 Pink/Cocos 正式战斗。2026-12-30 用户确认按目标花色染色，复查 Web Desktop。画面遵循[全项目美术规范](../../art-bible.md)。[手持花色牌](../suit-picker/README.md)负责选花色和选目标，本文只说明牌面变色时的反馈。

## 墨色跟随目标花色

黑桃用靛蓝，方片用 B 暖橙，梅花用青绿，红桃用绯红。《墨染》的紫墨属于卡内插画，实际染色由目标花色决定。牌面最终显示浅金骰上的花色刻印，颜色只用于辅助识别。调整色值请使用工坊组件色板。

## 玩家看到的过程

1. 选定花色后，原手牌回到扇形。点中目标即可继续操作。《变色戏法》升级后可以连续点两张，第二张无需等第一张落印。
2. 目标牌的骰印引出短墨线。墨迹顺着原插画的明暗向上浸染，纸纹边缘和小墨滴留在插画区。回落的墨滴碰到骰面时切换花色。骰子由下沿向上回弹，避开牌名。
3. 墨迹散去，插画恢复原色。骰印保留规则结算后的花色。重复染成相同花色时画面保持不动。染回印刷花色也会落印。
4. 2026-12-30 起，《染流》只给这次抽到的牌自动染色，不再要求点选旧手牌。新牌飞入手牌后再显示流染。《墨染》当令时，实际变色的手牌同时播放。回拨、保留、普通重绘和读档不触发流染。
5. 动效不阻塞输入。出牌、弃牌、换局或切换为减少动态效果时，直接显示已经结算的牌面。流染本身不增加扣费、开奖、音效或存档字段。
6. 前进和染色选择尚未完成时可以[撤回整张牌](../suit-picker/README.md)。这会恢复出牌前的战斗，不把恢复花色当作一次新的主动染色。

## 代码与数据

| 位置 | 职责 |
| --- | --- |
| `assets/game/core/systems/suits/SuitRuntime.ts` 与 `core/state/CombatEvents.ts` | 染色改变实际花色时发出临时事件 `card-dyed`，带卡牌实例、旧花色与新花色。旧花色可为空。 |
| `assets/game/presentation/cards/HandPresentation.ts` | 按命令批次处理事件。魔术师首次进入战斗时准备可复用的纸纹，发牌落位后启动该牌的动效。 |
| `assets/game/presentation/cards/CardPresentation.ts` 与 `effects/CardDyeEffect.ts` | 每张牌只延迟可见骰印的切换。结算、瞄准与读牌都按真实状态计算。牌离手、回收或重置时清理临时节点和材质参数。 |
| `assets/game/presentation/effects/CardDyeMotion.ts` 与 `DyePaper.ts` | 同一命令内同一实例只显示首尾差异。原生画面与工坊共用时间曲线、墨线、飞墨、纸纹和色阶顺序。 |
| `assets/ashen-labyrinth/interface/card-illustration.effect` | 在卡内插画的图集坐标上采样。只在流染时计算浸染边界和亮暗色阶，保留原卡的裁切和阴影。 |
| `assets/config/presentation/motion.json` 的 `dye`、`theme.json` 的 `layers.CardDye` | 工坊「动效 → 手牌染色」可预览四种花色并编辑时长、距离、推进、回墨、落印、浓度、边缘和飞墨数。「主题 → 组件色板 → 手牌染色」可为各花色分别调节六阶墨色。工坊展示节奏，实际插画受光在原生战斗中验收。 |

## 实机复核

- 仓库根目录运行 `npm run build:web`，再运行 `node tools/qa/magician-choices-fixture.cjs`。在输出地址中把页面名换成 `newColor.html`、`double.html`、`flow.html` 或 `allInk.html` 即可复现。样例仅在内存提供战斗存档，刷新可重试。
- `node tools/qa/magician-choices.cjs` 检查桌面操作及绘制帧。`--touch` 使用横屏触控模拟并开启减少动态效果。规则测试在 `tests/card-dye.test.cjs` 和 `tests/suit-hand-choice.test.cjs`。工坊回归在 `tools/qa/workshop-world.cjs`。
- 设置 `FFMPEG` 或使用环境中的 ffmpeg，执行 `node tools/stage-art-review.cjs` 和 `node output/designs/ui/dye-effects/native.cjs`。录制脚本只在原生绘制完成后读取画布，按实际时间合成静音录像。候选评审使用旧导出和试配脚本，勿再叠到已接入的战斗画面上。
- `node output/designs/ui/dye-effects/native-suits.cjs` 对同一张无花色《防御》分别选择四种花色，检查每次落印的骰面。按实测动画进度对齐原生绘制帧，输出[四花色对照](../../../../output/designs/ui/dye-effects/native/suits.gif)。
- [原速实机录像](../../../../output/designs/ui/dye-effects/native/battle.mp4)依次展示单张、连续两张、抽牌自动染色和整手染色。[落印近景](../../../../output/designs/ui/dye-effects/native/close.gif)使用《顺风一击》从黑桃染成红桃的过程。

正式证据位于 `viking://~/resources/projects/the-end/designs/ui/dye-effects/native/`。方片原稿、暖橙与琥珀的同牌对照保存在 `diamond/`，可用 `native-suits.cjs --diamond` 复现。第一轮与第二轮候选分别保存在同级的 `review/` 和 `ink/`。选花色与选目标的实机记录见 `viking://~/resources/projects/the-end/designs/ui/suit-picker/targets/`。
