# The end 当前系统清单

## 2026-12-11 · 营地遗物商店、仓库与技能树（已确认并实装）

守门人按件出售三件局外遗物：勘测底图（6 物资点，揭示下一步搜刮点与可得物资范围）、拾荒磁石（10，搜刮额外 +1 物资点）、止动怀表（16，每场战斗首回合第一张技能牌 0 体力）。每种 3 件库存，可重复购买；买到的遗物进入营地仓库，出发时最多带一件，失败或通关时消耗。技能树为永久成长，前置关系为「扎稳脚步」→「固守」/「先机」，费用 2 / 6 / 8 物资点。仓库同时承接物资卡兑换。

存档升至 `schemaVersion: 6`，新增 `campSkills`、`storedRelics`、`relicShopSales`、`carriedRelic`；v5 存档读取时把 `permanentRelics` 升级为 `storedRelics` 计数。实现见 `assets/game/core/content/GateCamp.ts`、`assets/game/core/SurvivalGame.ts`、`assets/game/core/state/GameState.ts`。

## 2026-11-30 · 背包安全箱（已确认并实装）

《The end》的常规背包与安全箱独立显示，负重上限分别为 30 和 10。每张物资卡占一个位置，负重按拾取时的数值累计。领取时优先放进常规背包，背包装不下时整张放入有空间的安全箱。休息节点可把任意一张拖到空格，或拖到另一张上交换。跨区交换同时检查两边负重，格位与保护状态一起存档。

焦土迷宫通关或在休息点撤离，两处物资卡一起入库。探索失败时，只有安全箱内的物资卡叠加到原有仓库。失败页显示本次抢救的张数，重新载入或点返营只恢复已经结算的结果。旧存档里的暂存副本沿用原位置和重量，直接获得保护。

格位与容量见 `assets/game/core/systems/SupplySlots.ts` 和 `InventoryRules.ts`。此前没有格位的物资按获得顺序填入所在区域。存档校验见 `assets/game/core/state/GameState.ts`，失败返营与仓库结算见 `assets/game/core/SurvivalGame.ts` 和 `assets/game/core/systems/ShelterRules.ts`。

## 2026-11-30 · 营地任务

《The end》玩家可从门前营地的“日志”查看“进入迷宫”。首个任务当前配置 3 物资点，成功入场自动到账。完成状态与实发数额写入存档，返营可在书上查看。任务和存档迁移见 `docs/designs/key-node-journal-system.md`。

## 2026-11-22 · 当前通用规则

已确认并实装。玩家血量上限为 10（**2026-11-29 起已调整为 50，以 `GameScenario.MAX_HEALTH` 与系统清单为准，本句保留为当时记录**），实际伤害扣到 0 即进入失败。失败返营恢复初始补给、牌组与血量。正式探索结束推进一天。版本 3 存档将旧护甲读为血量，保留既有进度。已经结算、尚未整备的旧返营存档若为 0，转换为 1 点血量以保留返营结果。

普通牌和物资点均计零重量。物资卡分别占用普通背包或安全箱的容量。战斗牌堆支持只读查看，抽牌堆归组并按牌名排序，弃牌堆最新在前。血量与容量规则见 `assets/game/core/systems/CombatRules.ts`、`InventoryRules.ts` 和 `assets/game/core/state/GameState.ts`。界面见 `designs/ui/wasteland-page-redesign.md`。

## 2026-11-28 · 焦土迷宫随机遭遇与怪物动作

2026-11-29 群战沿用蚀血的单目标规则。打中哪一只，就按那只受击前的生命结算附伤并保存持续回合。拳法反击对实际出手的敌人结算。搜刮与战斗的两类奖励沿用深度和稀有度权重，已掷出的候选可切换、暂留或读档取回。房型图标全图可见，勘测底图额外揭示下一步可达搜刮点的名称与物资卡提示。

《The end》已实装。卡牌工坊可配置各敌人的普攻、蓄势、重击、循环起点及两档伤害。普通战斗房在进入时从九种单怪和双鸟编组中等概率抽取，涵盖首战和终点。精英房单独抽取镇闸石螯。地图地点决定背景。编组定义在 `assets/game/core/content/LabyrinthEnemies.ts`。敌人的默认行动节奏按物种设置。双鸟编组的两只斯廷法洛斯鸟各有 5 点生命。默认前鸟先普攻、后鸟先蓄势，后鸟从序列的第二步开始。玩家可以点选或拖牌攻击任一活目标。结束回合后，存活成员按前后顺序行动，共用本回合剩余的玩家格挡。镇静可暂缓整组的原定行动，最后一只倒下后只结算一次房间奖励。存档保存各自血量、意图和下一只待行动的敌人。

进入已配置动作的怪物战斗时，存档记录本场动作顺序、伤害和当前步骤。敌方行动实际结算后才推进步骤。镇静提供的额外回合保留原意图。代码见 `assets/game/core/content/LabyrinthEnemies.ts`、`assets/game/core/systems/CombatRules.ts`、`assets/game/core/state/GameState.ts`。

## 2026-11-28 · 焦土迷宫奖励与武器

《The end》已实装。将用户已选的 23 张普通牌按原 ID 加入焦土迷宫的 `labyrinth.discoveryPool`。玩家可在工坊逐张调整。出发时记录当趟的奖励名单，战后和指定搜刮点按现有规则抽取至多三张，领取的牌进入当趟牌组。

焦土迷宫支持两个武器槽。普通武器占一格，盾矛占两格。满槽再打出一格武器时，先选择要替换的武器，确认才支付体力。盾矛装备期间累计蓄势，满层强化冲阵和护阵。装备力量按已有规则取最大值，再计入卡牌获得的力量。迷宫使用十张手牌上限与每回合开始抽四张（营地技能「先机」每场额外 +1），武器先生成战斗临时牌。实现见 `assets/game/core/systems/CombatRules.ts`、`assets/game/core/state/GameState.ts` 与 `assets/resources/data/cards.json`。

## 当前系统清单（焦土迷宫 `ashen-labyrinth@1`）

- 项目：The end，`C:\Users\Knock\Desktop\The end`
- 更新日期：2026-12-11（Asia/Shanghai）
- OpenViking：`viking://~/resources/projects/the-end/docs/game-systems.md`；保存与回读记录见 `docs/openviking-sync-status.json`。
- 相关代码：`assets/game/core/`（`SurvivalGame.ts`、`CombatRules.ts`、`InventoryRules.ts`、`RewardRules.ts`、`ExplorationRules.ts`、`ShelterRules.ts`、`SynthesisRules.ts`、`TaskRules.ts`）、`assets/game/application/GameSession.ts`、`assets/game/infrastructure/SaveRepository.ts`、`assets/game/presentation/`、`assets/resources/data/cards.json`、`assets/TheEnd.scene`、`tools/card-editor/`。

| 系统 | 当前实现 |
| --- | --- |
| 门前营地与任务 | 营地集成守门人入场/遗物交易、永久技能工作台、仓库物资兑换与火边任务日志。首次进入焦土迷宫自动奖励 3 物资点。 |
| 17 层随机迷宫与地下延展 | 逐步行动选路与 17 层随机迷宫；击败沉灯庭守门者后可选择继续进入地下迷宫或返营。 |
| 回合制卡牌战斗 | 玩家生命上限 50，起手 10 张基础牌、手牌上限 10、每回合抽 4 张；支持回合体力、格挡、镇静暂缓、蚀血、连击拳法与多目标群战。 |
| 武器与合成工作台 | 两个武器槽（盾矛占 2 格），武器每回合生成临时攻击牌；休息点工作台支持盾矛线、屠龙宝刀线等配方合成与单步撤销。 |
| 物资卡与安全箱 | 常规背包容量 30、安全箱容量 10；通关或撤离两区一并入库，战败时仅安全箱物资带回仓库。 |
| 稀有度与卡面 | 三档稀有度（普通 / 稀有 / 罕见）；全品级统一沉灯余火与古铜双框，哑光竖排文字竖签表达牌型与稀有度。 |
| 存档与进度 | `schemaVersion: 6`，自动保存完整探索、战斗、随机状态、仓库物资、营地技能、遗物库存与已售件数、任务完成记录、累计天数与通关次数；战败黑场转场返营并保留长期进度。 |
| 营地技能树 | 永久成长，物资点支付；前置链「扎稳脚步」→「固守」/「先机」，分别提供开场格挡与起手多抽一张。 |
| 遗物商店与仓库 | 守门人按件出售三件局外遗物（各有 3 件库存），买入即入库；出发最多携带一件，探索结束消耗。仓库同时用于物资卡兑换。 |

## 开发工具

已具备本地卡牌 Web 编辑器，使用 `npm run cards` 启动。支持新增、复制、编辑、删除卡牌与配方，配置费用、重量、三档稀有度、投放权重与插画，并提供卡面预览和真实 Cocos 试玩。数据保存到 `assets/resources/data/cards.json`，保存包含校验、引用保护、修订冲突检查和上一版备份。

初次试玩或游戏代码变更需要构建；仅修改卡牌数据时，保存并重开编辑器内的试玩可读取最新配置，当前对局维持原配置。

## 后续范围与场景入口

- 地图与探索：焦土迷宫采用 17 层竖向随机地图与地下迷宫延展，见 [焦土迷宫竖向随机地图](game-design.md#2026-11-26--焦土迷宫竖向随机地图)。
- 原生场景：`assets/TheEnd.scene`，包含门前营地、任务手记、路线地图、战斗、奖励、休整、仓库、技能、遗物商店与战败转场。
- 卡牌工坊：`assets/game/core/content/CardCatalog.ts`、`tools/card-editor-server.cjs`、`docs/card-editor-usage.md`。
