# The end 职业与共用卡牌

2026-12-28 · 战士首测牌组与固有遗物「百兵之心」已接入 Pink/Cocos 主游戏与内容工坊。用户已确认每张牌与新建牌的职业归属可配置、共用基础牌、职业模板和选角信息范围。战士正式形象和数值平衡待设计。归档于 `viking://~/resources/projects/the-end/designs/professions.md`。

## 玩家流程

在营地选择出发，点选魔术师或战士头像，确认职业后可从仓库选带最多 3 件不同的随行遗物。两职业共享栏位解锁进度，各自的固有遗物不占栏。选角和出发准备均不列起手牌。查看角色、返回选角或切换头像不会扣费、发牌或写入职业。免费出发成功后才建立这趟牌组和奖励池。职业选择沿用同一游戏、同一营地进度、同一地图生成规则和 30 种怪物。

| 当前配置 | 魔术师 | 战士 |
| --- | --- | --- |
| 共用基础牌 | B1 打击 5 张，B2 防御 5 张 | B1 打击 5 张，B2 防御 4 张 |
| 职业初始牌 | B3 顺风一击和 B4 起手拨骰各 1 张 | 蚀血 1 张 |
| 初始牌组总数 | 12 | 10 |
| 初始战斗奖励池 | 74 种 | 57 种，逐种解锁拳法收招后最多 64 种 |
| 固有遗物 | 四面骰 | 百兵之心 |
| 卡牌正面 | 骰面模板 | 无骰模板 |

两个职业均可携带仓库中的随行遗物。战士有 75 种正式牌，包括 3 种起始牌、57 种常规掉落、7 种本局解锁的拳法收招和 8 种合成专属。刀系、防战、蚀血、拳法的 13 条基础配方只在战士的探索中开放。详见[战斗卡评审](reincarnation-labyrinth-card-review.md)与[合成系统](card-synthesis-system.md)。

营火按实际持牌筛选有升级版且尚未升级的牌。两职业都能升级打击和防御。打击从 6 点伤害升至 9 点，防御从 5 点格挡升至 8 点。装备和合成独立于营火操作。见 `CampfireActions.ts`、`CampfireMenuModel.ts`。

**战士固有遗物「百兵之心」**　2026-12-28 · 名称与效果已确认并实装。战士每获得一张加入本次探索牌组的永久武器牌，生命上限和当前生命各增加 2 点。例如，40/64 变为 42/66，满血时仍保持满血。加成仅在本次探索内有效。

领取武器奖励、再次获得同名武器、合成出新武器（含升阶）都按新获得的张数触发。抽到或装备已有武器、生成临时牌均不触发。撤销合成时同步还原当前生命和上限；继续深入、读档保留，返营或战败清除。数值和说明见 `assets/config/gameplay/starting-relics.json`，在工坊「角色与探索 → 战士」编辑。相关逻辑见 `assets/game/core/systems/InventoryRules.ts`、`SynthesisRules.ts` 与 `assets/game/core/SurvivalGame.ts`。

## 所属职业与牌效

2026-12-26 更新 · 用户确认工坊中的每张牌和新建牌都能指定所属职业。`profession` 取值为 `magician`、`warrior` 或 `shared`。默认投放见上表，调整后按实际配置计算。`Professions.ts` 提供归属、可用范围和模板查询，`ContentRegistry.ts` 将两张来源表合并后筛选。旧资料缺失字段时，按原来的职业分配兼容读取。

卡牌归属控制卡库分类、开局发放、战斗奖励和物资搜刮。是否发放、发几张、是否参与抽取继续由卡牌的投放配置决定。更改归属保留编号、牌效、插画和升级关系。临时牌仍由对应的武器或招式生成，使用持有者的正面模板。永久收招奖励按所属职业筛选。

普通牌由 `CombatRules.ts` 处理。带编号的普通机制沿用已有结算，保留抽牌、多目标伤害、下回合效果和需要选择的操作。用户说明不会将依赖掷骰或花色的牌配置给战士。修改所属职业不会创建新的牌效或赠送四面骰。魔术师持有四面骰固有遗物；战士固有遗物见上文，并保留无骰卡面。

### 自定义魔术师牌的花色

2026-12-26 · 用户确认新建魔术师牌可选择四种花色或无花色。工坊使用与原生卡面相同的图集。`cards.json` 中的 `suit` 保存 `♠`、`♦`、`♣`、`♥` 或 `null`。新建默认无花色，已有无字段的魔术师牌仍按无花色读取。职业归属与花色分开配置。物资、战士和共用新卡不分配印刷花色，原有编号牌的花色与升级沿用原规则。

`SuitCards.customSuitPrint` 提供普通牌参与当令和花色判定所需的信息。`SuitQueries.ts` 读取本回合染色后的实际花色，`SuitCombat.ts` 负责支付、记录、复制与自动出牌，`CombatRules.ts` 继续执行原有卡牌效果。临时染色随回合结束清除，存读档保留印刷花色和当回合状态。只选花色不会给这张牌新增额外伤害或格挡。

## 同一张牌，按职业呈现

`assets/config/gameplay/four-suit-cards.json` 中的 B1、B2 及其升级数值是唯一来源。`SuitCards.ts` 保留稳定的 `suit_b1`、`suit_b2` 和对应 `_plus` 编号。`ContentRegistry.ts` 把同一定义对象放入两边的卡库视图。每次发牌生成单独的手牌实例，某一趟升级一张牌不会改写定义、其他副本或以后出发的牌组。

`assets/game/core/content/Professions.ts` 集中判断职业、共用范围和模板。`CardViewModel.ts`、`CardPresentation.ts` 和 `SuitFace.ts` 按当前职业渲染。手牌、牌堆、牌组、奖励与营火共用这个判断。`assets/config/presentation/theme.json` 的 `layout` 和 `warriorLayout` 分开保存两套正面的位置与尺寸。共用卡牌继续引用同一份图集格位。表现决策查[美术规范](art-bible.md)。

`assets/resources/data/cards.json` 的 `labyrinth.warriorSharedStarter` 已开启。两职业共用 B1、B2 的牌效，各自配置开局张数。战士读取 `labyrinth.starter` 的 `suit_b1` 和 `suit_b2`，缺省时沿用编号牌的张数。魔术师从 `four-suit-cards.json` 读取张数。`labyrinth.warriorExtras` 按所属职业追加初始牌，当前仅含 1 张战士蚀血。`labyrinth.discoveryPool` 列出非编号牌的常规战斗奖励候选。

## 工坊与读档

**2027-01-01 · 换牌戏法与手气正旺已接入。** 新出发的魔术师奖励池追加 73 号无花色蓝色技能和 74 号无花色蓝色能力。旧旅程保留出发时的奖励池和已发选项。旧档牌表由 `RunSaveCodec.ts` 按新增字段和新卡接入前的规则复核，`SaveValidation.ts` 继续检查原有编号及职业归属。读档后新打出的飞射按 8 枚上限兑现。

2026-12-27 按定稿清理 46 条旧记录，包括零费的基础攻击、基础躲避、重复的攻防牌、镇静、旧盾矛和三阶磨刀石。2027-01-01 更新，工坊默认共 231 条记录，含魔术师专属 76 种、战士专属 73 种、共用 2 种、武器生成的临时牌 8 种、物资 72 种。两个职业页都包含共用牌，战士显示 75 种，魔术师显示 78 种。临时牌独立编辑。详见[工坊说明](../card-editor-usage.md)。

当前 v6 槽中匹配兼容规则的战士探索按原牌组续玩。`ContentRegistry.ts` 只为旧档中的持牌、已提交材料、已展示旧奖励及其生成牌读取 `assets/config/gameplay/previous-warrior-cards.json`。该表只读。九张版探索保留原有战斗状态，回营后再次出发按十张版发牌。

2026-12-30 · 两职业使用同一套选角和存档流程。`CampClassSelection.ts` 从 `camp-presentation.json` 读取选角信息，战士暂用 `e07` 重甲持剑白模。`UiActionRouter.ts` 将待选职业交给 `GameSession.ts`。

两职业共用 `ashen-labyrinth@5` 和 `the-end.run.four-suit.v6`。用户确认新版统一从新档开始。`FourSuitSaves.ts` 仅加载 v6，清理 `the-end.run.v1`、四面骰 v1 至 v5 及各自备份，保留新槽的自动备份。工坊草稿和显示设置不受影响。`RunSaveCodec.ts` 按职业核对当前槽内的存档。缺失当令出牌计数的花色战斗按规则不兼容处理。

`SaveValidation.ts` 对缺少职业标识的现行存档按魔术师恢复，拒绝跨职业专属牌和不匹配的战斗状态，并校验未完成的花色出牌、探索开刃、绑定拳套和战斗中已提交的材料。`WarriorState.ts` 与 `BattleSaveValidation.ts` 校验战斗内的装甲、蓄势、能力和待选项。战士的额外回合单独记录被推迟的敌方行动次数。

验证入口为 `tests/card-ownership.test.cjs`、`tools/qa/card-ownership-web.cjs`、`tests/professions.test.cjs`、`tests/ui-actions.test.cjs`、`tools/qa/professions-web.cjs`、`tools/test-workshop-web.cjs` 和 `tools/qa/workshop-world.cjs`。结果查[验证记录](../card-editor-verification.md)。
