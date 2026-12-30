# The end 职业与共用卡牌

2026-12-27 · 战士首测牌组已接入。用户已确认每张牌与新建牌的职业归属可配置、共用基础牌、职业模板和选角信息范围。已接入 Pink/Cocos 主游戏与内容工坊。战士正式形象、专属遗物和数值平衡待设计。归档于 `viking://~/resources/projects/the-end/designs/professions.md`。

## 玩家流程

在营地选择出发，点选魔术师或战士头像，再确认职业和投入档位。选角和出发准备均不列起手牌。查看角色、返回选角或切换头像不会扣费、发牌或写入职业。确认出发成功后才建立这趟牌组和奖励池。职业选择沿用同一游戏、同一营地进度、同一地图生成规则和 30 种怪物。

| 当前配置 | 魔术师 | 战士 |
| --- | --- | --- |
| 共用基础牌 | B1 打击 5 张，B2 防御 5 张 | 默认关闭共用起手 |
| 职业初始牌 | B3 顺风一击和 B4 起手拨骰各 1 张 | 攻击 4 张，防御 4 张，蚀血 1 张 |
| 初始牌组总数 | 12 | 9 |
| 初始战斗奖励池 | 72 种 | 57 种，逐种解锁拳法收招后最多 64 种 |
| 固有遗物 | 四面骰 | 暂无 |
| 卡牌正面 | 骰面模板 | 无骰模板 |

两个职业均可携带仓库中的随行遗物。战士有 75 种正式牌，包括 3 种起始牌、57 种常规掉落、7 种本局解锁的拳法收招和 8 种合成专属。刀系、防战、蚀血、拳法的 13 条基础配方只在战士的探索中开放。详见[战斗卡评审](reincarnation-labyrinth-card-review.md)与[合成系统](card-synthesis-system.md)。

营火按实际持牌筛选有升级版且尚未升级的牌。战士首测牌组尚无升级版，受伤时可恢复生命，满生命时可休息。装备和合成独立于营火操作。魔术师的共用打击、防御可升级。见 `CampfireActions.ts`、`CampfireMenuModel.ts`。

## 所属职业与牌效

2026-12-26 更新 · 用户确认工坊中的每张牌和新建牌都能指定所属职业。`profession` 取值为 `magician`、`warrior` 或 `shared`。默认投放见上表，调整后按实际配置计算。`Professions.ts` 提供归属、可用范围和模板查询，`ContentRegistry.ts` 将两张来源表合并后筛选。旧资料缺失字段时，按原来的职业分配兼容读取。

卡牌归属控制卡库分类、开局发放、战斗奖励和物资搜刮。是否发放、发几张、是否参与抽取继续由卡牌的投放配置决定。更改归属保留编号、牌效、插画和升级关系。临时牌仍由对应的武器或招式生成，使用持有者的正面模板。永久收招奖励按所属职业筛选。

普通牌由 `CombatRules.ts` 处理。带编号的普通机制沿用已有结算，保留抽牌、多目标伤害、下回合效果和需要选择的操作。用户说明不会将依赖掷骰或花色的牌配置给战士。修改所属职业不会创建新的牌效或赠送四面骰。魔术师持有固有遗物，战士保留无骰卡面。

### 自定义魔术师牌的花色

2026-12-26 · 用户确认新建魔术师牌可选择四种花色或无花色。工坊使用与原生卡面相同的图集。`cards.json` 中的 `suit` 保存 `♠`、`♦`、`♣`、`♥` 或 `null`。新建默认无花色，已有无字段的魔术师牌仍按无花色读取。职业归属与花色分开配置。物资、战士和共用新卡不分配印刷花色，原有编号牌的花色与升级沿用原规则。

`SuitCards.customSuitPrint` 提供普通牌参与当令和花色判定所需的信息。`SuitQueries.ts` 读取本回合染色后的实际花色，`SuitCombat.ts` 负责支付、记录、复制与自动出牌，`CombatRules.ts` 继续执行原有卡牌效果。临时染色随回合结束清除，存读档保留印刷花色和当回合状态。只选花色不会给这张牌新增额外伤害或格挡。

## 同一张牌，按职业呈现

`assets/config/gameplay/four-suit-cards.json` 中的 B1、B2 及其升级数值是唯一来源。`SuitCards.ts` 保留稳定的 `suit_b1`、`suit_b2` 和对应 `_plus` 编号。`ContentRegistry.ts` 把同一定义对象放入两边的卡库视图。每次发牌生成单独的手牌实例，某一趟升级一张牌不会改写定义、其他副本或以后出发的牌组。

`assets/game/core/content/Professions.ts` 集中判断职业、共用范围和模板。`CardViewModel.ts`、`CardPresentation.ts` 和 `SuitFace.ts` 按当前职业渲染。手牌、牌堆、牌组、奖励与营火共用这个判断。`assets/config/presentation/theme.json` 的 `layout` 和 `warriorLayout` 分开保存两套正面的位置与尺寸。共用卡牌继续引用同一份图集格位。表现决策查[美术规范](art-bible.md)。

`assets/resources/data/cards.json` 维护旧卡、自定义新卡及物资。`labyrinth.warriorSharedStarter` 控制战士是否发放共用编号起始牌，当前为 `false`，缺省时沿用旧配置的共用起手。`labyrinth.warriorExtras` 按卡牌所属职业提供初始牌。`labyrinth.discoveryPool` 是这些记录的战斗奖励候选。`labyrinth.starter` 仅供历史兼容与回归。编号卡牌仍在 `four-suit-cards.json`，两种格式均支持三种归属。

## 工坊与读档

「卡牌库 → 共用」列出所有共用战斗牌。物资另列。切换预览职业后，普通版与升级版继续读同一份草稿。默认共 207 条不同记录，由魔术师专属 74 条、战士专属 127 条、两边共用 2 条和物资 4 条构成。战士的记录数包含临时牌和旧存档兼容牌。详见[工坊说明](../card-editor-usage.md)。

2026-12-30 · 两职业使用同一套选角和存档流程。`CampClassSelection.ts` 从 `camp-presentation.json` 读取选角信息，战士暂用 `e07` 重甲持剑白模。`UiActionRouter.ts` 将待选职业交给 `GameSession.ts`。

两职业共用 `ashen-labyrinth@5` 和 `the-end.run.four-suit.v6`。用户确认新版统一从新档开始。`FourSuitSaves.ts` 仅加载 v6，清理 `the-end.run.v1`、四面骰 v1 至 v5 及各自备份，保留新槽的自动备份。工坊草稿和显示设置不受影响。`RunSaveCodec.ts` 按职业核对当前槽内的存档。缺失当令出牌计数的花色战斗按规则不兼容处理。

`SaveValidation.ts` 对缺少职业标识的现行存档按魔术师恢复，拒绝跨职业专属牌和不匹配的战斗状态，并校验未完成的花色出牌、探索开刃、绑定拳套和战斗中已提交的材料。`WarriorState.ts` 与 `BattleSaveValidation.ts` 校验战斗内的装甲、蓄势、能力和待选项。战士的额外回合单独记录被推迟的敌方行动次数。

验证入口为 `tests/card-ownership.test.cjs`、`tools/qa/card-ownership-web.cjs`、`tests/professions.test.cjs`、`tests/ui-actions.test.cjs`、`tools/qa/professions-web.cjs`、`tools/test-workshop-web.cjs` 和 `tools/qa/workshop-world.cjs`。结果查[验证记录](../card-editor-verification.md)。
