# The end 正式游戏开发方向与当前差距

## 2026-12-11 · 营地经济闭环与存档 v6

- 项目：The end
- 日期：2026-12-11（Asia/Shanghai）
- 状态：已实装
- 同步地址：`viking://~/resources/projects/the-end/designs/production-direction.md`

- 门前营地形成完整经济闭环：物资卡兑换物资点 → 物资点用于入场档位、永久技能与遗物购买；遗物入库后可带入下一趟，探索结束消耗。
- 存档升至 `schemaVersion: 6`，新增 `campSkills`、`storedRelics`、`relicShopSales`、`carriedRelic`。v5 存档读取时把 `permanentRelics` 升级为 `storedRelics`；v1–v4 迁移保持移除。
- 战斗结算重构为显式动作队列与分阶段伤害管线，事件流不写入存档，因此本次不构成新的存档版本变更来源。
- 本节覆盖下方 2026-12-05 节中"仅保留 `schemaVersion: 5`"的表述；该节其余清理决定仍然有效。

## 2026-12-07 · 地图统一为预生成 1~3 岔路图与迷雾大类选择

- 项目：The end
- 日期：2026-12-07（Asia/Shanghai）
- 状态：已确认并完成实装与验证
- 同步地址：`viking://~/resources/projects/the-end/designs/production-direction.md`

本节覆盖 2026-11-29 节中关于 `trail-v1` 步进二选一地图的记录：

- 经用户 2026-12-07 确认，正式焦土迷宫（`stage = 1`）与后续地下迷宫（`stage >= 2`）统一使用 `generateAshenLabyrinthMap` 预生成 17 层 1~3 岔路连通有向图，移除 `trail-v1`（`ExplorationTrail.ts`）现场步进生成器及对应存档模式分支。
- 表现层保留迷雾石庭、已走脚印与前方可达篝火/首领地标；中央候选区按车道从左到右排列 1~3 个选项，且仅显示房间大类图标（战斗 / 精英 / 首领 / 休息 / 搜刮），不再叠加细化子印记；勘测底图遗物的物资点阵提示保留。
- 实现与验收见 `assets/game/core/content/ExpeditionMap.ts`、`assets/game/core/systems/ExplorationRules.ts`、`assets/game/presentation/map/RouteMapModel.ts`、`assets/game/presentation/map/TrailEngraving.ts` 及 [焦土迷宫整页与交互设计](designs/ui/wasteland-page-redesign.md)。

## 2026-12-05 · 移除历史兼容与存档收口确认

- 项目：The end
- 日期：2026-12-05（Asia/Shanghai）
- 状态：已确认并完成清理与验证
- 同步地址：`viking://~/resources/projects/the-end/designs/production-direction.md`

本节更新 2026-12-02 节中“旧存档自动转换 / 旧编辑器奖励池迁移”策略：

- 经用户 2026-12-05 明确确认，彻底移除 `schemaVersion` v1–v4 旧存档迁移、历史 `catalogHash` 兼容以及已废弃的旧教学与历史实验剧本分支，仅保留当前正式焦土迷宫（`ashen-labyrinth@1`、`schemaVersion: 5`；现为 v6，见 2026-12-11 节）运行路径与存档校验。
- 网页编辑器不再兼容旧 `decks`/`enabledDecks` 字段迁移，直接使用有序去重的 `labyrinth.discoveryPool` 校验；无效配置仍保留上一份有效配置。
- `tools/` 下的历史脚本按用户要求保留归档，不纳入本轮删除。
- 涉及入口：`assets/game/core/content/GameScenario.ts`、`CardCatalog.ts`、`assets/game/core/state/GameState.ts`、`assets/game/infrastructure/SaveRepository.ts`、`assets/game/core/systems/*.ts`、`assets/game/application/GameSession.ts`、`assets/game/presentation/`。

## 2026-12-02 · 冲突后的正式规则确认

本节覆盖较早草案中与当前正式焦土迷宫冲突的数值和流程。正式入口默认进入焦土迷宫，旧教学入口退出正式流程。

- 玩家生命上限为 50。焦土迷宫使用新敌人池、新路线和新房间名称。
- 每趟探索使用 10 张固定起始牌，手牌上限为 10，每回合抽 4 张。战斗体力和镇静系统保留。
- 合成、武器槽、武器生成攻击牌和盾矛、屠龙宝刀路线保留。生成的临时攻击牌在战斗结束时清除。
- 每趟探索独立组牌。普通战斗卡可以重复拥有，不能从上一趟带入下一趟。基础卡和现金牌受保护。
- 战斗奖励必须同时提供战斗卡和物资卡。战斗卡展示 3 张并最多领取 1 张，可以放弃。搜刮奖励必须提供物资卡，可以额外提供战斗卡。
- 地图合成需要权限，配方开局可见，工作台支持单步撤销。旧存档直接转换为当前焦土迷宫规则，旧编辑器奖励池自动去重迁移，无效卡牌配置保留上一份有效配置。
- 正式路线允许失败。失败结算、保存的物资卡和重新出发按当前焦土迷宫规则处理。

实现入口见 `assets/game/core/SurvivalGame.ts`、`assets/game/core/state/GameState.ts`、`assets/game/core/systems/RewardRules.ts`、`assets/game/core/systems/CombatRules.ts`、`assets/game/application/GameSession.ts` 和 `assets/game/presentation/GameDirector.ts`。

> 2026-11-29 正式焦土迷宫已改用逐步选择行动的地图。从营地新出发时，玩家预见休息点和首领，每个普通地点从两项候选中选一个，游戏自动画出实际行迹。首版每段固定四个探索地点。既有岔路存档可走完原来的一趟。规则与界面见 [行动与行迹](designs/ui/wasteland-page-redesign.md)，实现见 `assets/game/core/content/ExplorationTrail.ts`。

> 2026-11-22 正式新局进入焦土迷宫门前营地。焦土迷宫支持镇静双路线与网页配置的发现牌组。玩家使用血量，归零即时战败。物资卡计重，战斗牌堆可打开查阅。当前流程和验证见 `docs/vertical-slice.md`、`docs/game-studios-evidence.json` 与 `docs/game-systems.md`。

- 项目：The end，`C:\Users\Knock\Desktop\The end`
- 日期：2026-11-14（Asia/Shanghai）
- 状态：正式游戏开发方向已由用户确认；下述系统拆分与实施次序为基于当前代码的工程建议，具体新玩法尚未确认。
- 用户要求：面向成熟游戏开发，后续方案与实现不要受现有 demo 范围限制。
- 最新范围（2026-11-15）：保留画风与架构统一方向；用户追加背包、奖励选牌、出战编组、局内地图重做，并明确先完成体力系统，再复查美术与界面。新开局已接入进入档位与回合体力；其他正式流程不随本次变更自动扩大。正式系统表对照见 formal-system-reference.md。
- 当前代码依据：`assets/game/core/SurvivalGame.ts`、`assets/game/application/GameSession.ts`、`assets/game/presentation/GameDirector.ts`、`assets/game/presentation/ui/`、`assets/game/infrastructure/SaveRepository.ts`、`assets/resources/data/cards.json`、`assets/TheEnd.scene`。下方差距表中的旧名为重构起点记录。
- 资料依据：`AGENTS.md`、`docs/game-systems.md`、`docs/game-design.md`。
- OpenViking：`viking://~/resources/projects/the-end/designs/production-direction.md`；先前离线记录由恢复后的逐项归档替代，实际状态见 docs/openviking-sync-status.json。

## 已确认的开发原则

2026-11-15 后续视觉评审：用户要求重做整体页面，并否决后台侧栏、大色块、PPT式界面。完整设计见 `game-design.md`，美术方向以 `docs/designs/art-bible.md`（焦土迷宫）为准。

现有原型是起点和回归样例。教学阶段的功能上限不再作为后续拒绝扩展的依据，正式实现按持续迭代所需的模块边界、存档能力、内容配置、调试和验证考虑。

成熟度通过完整可玩的流程、清楚的职责、可靠的进度保存和可验证的行为建立。系统规模与功能数量按实际玩法需求增长；通用接口以已有复用点为依据，避免业务难以追踪。

正式探索成功或失败均过一天，教学失败仍在第 1 天。2026-11-16 用户取消每日结算与每日物资消耗。2026-11-30 用户将关键节点剧情弹页改为营地任务日志。首次进入焦土迷宫自动获得物资点，正式失败保留天数、通关次数和任务完成记录。实现见 `docs/designs/key-node-journal-system.md` 与 `assets/game/core/content/CampTasks.ts`。

2026-11-30 玩家确认用原暂存空间作为安全箱，箱内物资卡在探索失败时也能带回。常规背包和安全箱分区显示，休息点可逐张拖动换位、交换或跨区收纳。焦土迷宫成功撤离或通关时，两区物资一起入库。已实现于 `assets/game/core/systems/InventoryRules.ts`、`ShelterRules.ts` 和 `assets/game/core/SurvivalGame.ts`。

## 当前实现与正式化差距

下表保留启动本轮重构时的差距记录。当前分层、进度保存、按钮命名与角色接入已发生变化，以 architecture.md、designs/ui/card-component.md 和 refactor-verification.json 为准；其他 UI 与正式版运行规则仍在后续范围内。

| 当前代码事实 | 正式化需要处理的边界 |
| --- | --- |
| `SurvivalGame` 同时管理路线、战斗、背包、日结算和失败重置 | 按实际系统边界拆分规则与状态；用应用层串起完整流程 |
| `ROUTES` 只有 A/B 固定路线，`finishDay()` 直接进入第 2 天终点 | 将教学流程定义与可持续的探索、日循环、结束条件分离 |
| `fail()` 调用全量 `reset()` | 明确一次探索失败、战役进度、永久收藏等不同生命周期，再实现失败与恢复规则 |
| 当前没有查到玩家存档实现 | 设计可序列化状态、版本号、保存时机、读取校验和升级方式；卡牌配置备份不承担玩家存档职责 |
| 卡牌定义已统一 JSON，并有共享校验和本地编辑器 | 进一步区分通用定义校验、具体剧本配置及玩法约束，按新机制扩展效果执行 |
| `CardCatalog` 保留固定系统 ID 与起始约束 | 逐条判断哪些是已确认的正式规则，哪些只是教学配置，不直接取消全部约束 |
| `SurvivalView` 汇集较多业务分支与页面索引 | 页面绑定、输入转换、游戏命令和规则执行形成可追踪的边界 |
| `UIAction` 实际要求 Button，并监听其点击 | 名称与当前职责对齐；`ButtonAction` 是该组件合适的后续命名候选，不据此假定需要更大的通用框架 |
| 原生 Scene、Prefab、AnimationClip 已存在；此前 Pink 会话出现 Inspector/动画面板异常 | 引擎编辑工作流也纳入验收，实际组件与动画能够在编辑器中选择、检查和预览 |

## 建议的实施次序

1. **整理现有核心与边界。** 保留已验证规则，分清配置、单次探索状态、战斗状态、游戏命令和界面表现，将教学流程作为可替换的剧本或关卡配置。
2. **确定持续游玩的完整闭环。** 设计出发、探索、返家、结算、下一次出发及终局条件；同时明确失败后哪些状态保留、哪些丢失。不能只去掉“第 2 天结束”文案就认定日循环完成。
3. **落地进度持久化。** 以明确的数据生命周期设计存档，覆盖继续游戏、异常中断、配置变化及版本升级，保持规则层独立于具体存储平台。
4. **逐项扩展内容系统。** 根据玩法方案增加地图、敌人、事件、卡牌机制和长期成长；数据工具与游戏同步扩展。
5. **持续完善表现与交付。** 规则正确性、交互稳定性、真实引擎资源编辑、性能、异常处理和打包检查随相应功能推进。

这些次序是工程建议，不代表本轮已经实现上述系统。当前 40 条测试和既有浏览器流程可作为后续迁移基线，变更行为时更新相应验收。

## 尚待设计的玩法

- 连续探索与天数的推进、正式胜负条件。
- 永久收藏、出战卡组、探索背包和仓库的关系。
- 正式版失败损失、撤离以及恢复机制。
- 新卡牌效果的组合方式、敌人意图与事件扩展方式。
- 存档粒度、长期成长范围与首个发布平台。

后续应围绕正在实现的功能补齐这些决定，记录原因；不能将本表直接当成用户已确认的详细需求。

## 本轮落地与同步清单

本轮将开发方向写入 `AGENTS.md`，形成当前差距与实施建议，并在系统清单中标注“当前实现范围”和“未来开发上限”的区别。没有擅自更改游戏规则或宣称正式化已完成。

归档地址（保存及回读状态见 docs/openviking-sync-status.json）：

- `AGENTS.md`：更新原约定资料 `viking://~/resources/projects/the-end/docs/agent-conventions.md`。
- 本说明：检索后更新或创建 `viking://~/resources/projects/the-end/designs/production-direction.md`。
- `docs/game-systems.md`：检索后更新或创建 `viking://~/resources/projects/the-end/docs/game-systems.md`。

保存后需回读验证；若采用导入已有文件，使用 add_resource 并保留来源，不能把提交任务当成索引完成。
