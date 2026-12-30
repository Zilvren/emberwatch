# The end · 四面骰职业出生遗物

2026-12-21（北京时间） · 玩家明确要求将当前带花色的四面骰制作成遗物，并由该角色出生时自带。

## 规则及所有权

2026-12-26 更新 · 四面骰是魔术师的固有遗物。战士不持有。同一张共用牌由谁使用，取决于[本趟职业](professions.md)。角色创建、返回营地、失败后恢复、继续深入以及载入同职业旧存档时均持有。职业固有遗物由职业定义确定，随行遗物仍通过原有营地购物、仓库及入场携带流程处理。职业遗物本身没有购买价格或仓库数量。

遗物说明沿用职业既有掷骰和当令机制。每回合正式掷骰确定当前花色，与骰面同色的牌会当令，其他花色也可以靠牌效当令，四灯齐亮后再正式掷骰或向前结算满轮。原战斗系统负责结算这些规则。

## 2026-12-30 · 开局罗盘

**《The end》 · 用户确认调整，已接入。** 魔术师每场战斗第一次自然掷骰后，罗盘额外抽 1 张牌，优先从与骰面同色的牌中随机选。没有同色牌时，优先抽牌堆中第一张起手拨骰，普通和升级版都算。再找不到就取牌堆顶。按原规则处理空牌堆与手牌上限。随后照常发牌，「先机」独立计算。战士、普通抽牌和后续回合均不受影响。

`assets/game/core/systems/SuitCombat.ts` 限定首回合，`assets/game/core/queries/SuitQueries.ts` 选择候选，`assets/game/core/systems/suits/SuitRuntime.ts` 从实际牌堆取牌。`BattleRelicBar.ts` 只在战斗中悬停四面骰时展示开局罗盘词条，名称引用 B4。选角和出发准备页仍不列起手牌。工坊使用同一文案与当前草稿的 B4 牌名，见[工坊预览](../../output/playwright/magician-terms-opening-20261230/compass.png)。

## 数据和界面

- `assets/config/gameplay/starting-relics.json` 定义职业出生遗物的稳定 ID、名称和说明。`StartingRelics.ts` 根据当前章节和职业返回不可变的遗物定义，`SurvivalGame.startingRelics` 和 `GameReadModel` 暴露只读所有权。存档中的职业标识能够恢复固有遗物。战斗组合根通过四面骰遗物的持有状态提供 `usesSuits` 端口，掷骰和当令结算仍由原职业战斗系统执行。
- `EntrySelection.ts` 根据待出发职业展示固有遗物。战士只显示随行遗物槽。`BattleRelicBar.ts` 将职业遗物排在随行遗物之前，四面骰图标随当前真实骰面切换，悬停显示名称、当前花色和机制说明。
- 图标使用用户当前选择的 A、R3、P5、03 深刻实心骰面，与手牌共用材质和照明。`docs/designs/ui/hand-hd/d4/solid/bake-relic.cjs` 从原三维模型生成透明的四面图集，显式运行 `bake.cjs` 时会同步更新手牌和遗物美术。`starting-relic-art.json` 定义图集尺寸、边距和花色顺序，`StartingRelicArt.ts` 负责原生 SpriteFrame 加载。资产为 `assets/resources/art/starting-die-relic.png`。

## 2026-12-26 · 静态骰面

**已执行用户要求，旧动画已移除，新动画待重新设计。** 战斗开场、换回合和读档时，`BattleRelicBar.ts` 直接用 `battle.suit.face` 更新遗物栏。花色与点亮状态由原战斗规则结算。保留手牌飞入、抽弃牌声和战斗配乐，去掉原先的中央抛掷、翻滚、触地、花色揭晓及对应的输入等待和配乐衰减。

`StartingRelicArt.ts` 只预载静态四面图集。此前的四段落地音保留在 `art-source/ashen-labyrinth/audio/source/`，不随游戏加载。原选稿和演出记录留在[决策历史](art-decision-log.md)。当前取样见[静态骰面验证](art-validation.md#static-die)。

## 验证与交付

`tests/four-suit-starting-relic.test.cjs` 覆盖四张静态骰面切片、重复预载、换回合、存档续接、职业固有遗物和随行遗物的边界。

## 早期静态图标验收记录

实际 Web Desktop 验收使用隔离临时会话。新角色在营地即拥有四面骰，出发页在 1440 × 900 及 1024 × 768 中显示自带遗物及单独的随行遗物槽。战斗首回合的实际黑桃骰面显示于首个遗物位，结束一轮后自然掷骰变为梅花，图标随之更新。另载入携带止动怀表的独立战斗样本，两个遗物位同时显示四面骰与怀表。悬停可查看职业遗物名称、骰面和规则说明。

[四个遗物骰面](../../output/designs/ui/starting-relic/icons.png) · [出生持有与出发页](../../output/designs/ui/starting-relic/entry-relic.png) · [小窗口出发页](../../output/designs/ui/starting-relic/entry-small.png) · [战斗遗物及说明](../../output/designs/ui/starting-relic/battle-relic.png) · [自然掷骰后花色变化](../../output/designs/ui/starting-relic/battle-die-changed.png) · [同时携带随行遗物](../../output/designs/ui/starting-relic/battle-two-relics.png)。实际界面已核对。

归档位置为 `viking://~/resources/projects/the-end/designs/four-suit-starting-relic.md`。
