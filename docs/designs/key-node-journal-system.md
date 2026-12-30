# The end 营地任务日志与探索进度

## 2026-12-29 · 任务板与指定物资（方向已确认，规则待设计）

《The end / 轮回迷宫》沿用营地「日志」作为任务板，任务可以要求收集指定物资。找到物资、带回营地或交付实物，哪一步算完成尚未确定。当前 `assets/config/gameplay/camp.json` 只配置了「进入迷宫」，`assets/game/core/systems/TaskRules.ts` 负责发放奖励并防止重复领取，尚未实现指定物资收集任务。

## 2026-11-30 · 营地任务日志

适用项目为《The end》焦土迷宫。玩家已确认把关键节点自动弹页改为可主动查看的任务。当前实现配置了一个目标“进入迷宫”，奖励暂定为 3 物资点。

玩家从门前营地开始。翻开“日志”，右页列出目标、出发提示和奖励。首次成功从石门出发时，系统先扣所选档位的入场费，再给付任务奖励，在同一次自动保存中记录确实到账的数量。即使从未翻书，成功入场也能完成目标。查看档位和取消均不结算。若物资点已接近上限，只计入剩余空间能容纳的点数。

返营后再次翻书，右页显示“已完成”和实发物资。营地失败恢复、再次入场和读档均保留这条记录。确认重开游戏会重新开始任务。正式探索成败按原规则过一天，教学通关直接进入正式整备。地图通关次数单独保存。

任务定义见 `assets/game/core/content/CampTasks.ts`，给付和去重见 `assets/game/core/systems/TaskRules.ts`，出发入口见 `assets/game/core/SurvivalGame.ts`。v5 存档的 `taskRewards` 按任务 ID 保存实发点数，`mapClears` 记录各地图通关次数。读取旧档时，开场待阅读状态转入营地，已有迷宫探索、返营或失败进度的玩家一次性获得首个任务奖励，在途卡牌和战斗照常恢复。迁移见 `assets/game/core/state/GameState.ts`。

声音开关落在左页下角的铃印，右页书边的“合上”布签可返回营地。原生场景与操作验证见 `docs/designs/ui/ux-review.md` 和 `tests/task-progression.test.cjs`。

以下为 2026-11-28 及以前的历史实现记录，供对照旧版存档。

## 2026-11-28 · 营地任务手记与新一趟探索

《The end》门前营地的书现已作为当前任务的独立阅读页。用户确认任务尚未制作，右页显示真实空状态，翻书不把关键剧情标成已读。关键剧情仍由 `JournalRules.ts` 按既有节点触发。迷宫营地取消付费治疗和随行牌册，每次成功出发时按设定恢复初始血量并发新起始牌。先前入营时带着起始牌的历史存档也在出发时重建牌组，在途读档继续原有战斗。永久技能、已入库物资和关键节点记录沿用存档。实现见 `assets/game/core/SurvivalGame.ts`、`assets/game/core/systems/ShelterRules.ts`、`assets/game/presentation/ui/CampTaskJournal.ts`。

## 2026-11-28 · 战斗行动记录下线

《The end》已按用户要求移除「本日行动记录」及写入存档的行动流水。营地剧情继续保存关键节点、固定文案 ID、发生天数和已读标记。旧探索续局时沿用这些字段及原有战斗牌序。兼容读取见 `assets/game/core/state/GameState.ts`，节点触发见 `assets/game/core/systems/JournalRules.ts`，恢复回归见 `tests/session-save.test.cjs`。

## 2026-11-22 · 血量与失败返营

已确认并实装。血量归零当次即进入失败页，正式探索推进一天并保留已记录的关键日志，教学失败仍留在第 1 天。从失败页返营时重新获得初始血量、物资和牌组。版本 3 的存档保留旧日志的实际日期与已读情况。当前实现见 `assets/game/core/SurvivalGame.ts` 和 `assets/game/application/GameSession.ts`，验证见 `docs/game-studios-evidence.json`。

- 项目：The end，`D:/qsrizhi/emberwatch`。
- 日期：2026-11-16，Asia/Hong_Kong。
- 状态：循环与失败恢复规则已由用户确认；已实现，验收见 `docs/core-loop-verification.json`。现有文案是首批内容，后续剧情尚未定稿。
- 归档于 `viking://~/resources/projects/the-end/designs/key-node-journal-system.md`。2026-11-28 已回读核对全文。

## 已确认规则

正式地图每结束一次探索，无论通关或失败，都推进一天。取消每日结算与每日生存物资扣除。教学失败仍锁第 1 天，教学通关后可以继续正式探索。

日志按关键节点触发。条件满足时保存固定文案 ID、实际日期和已读状态；普通日子不显示日志。同一节点文案相同，触发日期随玩家而变。按探索结果产生后推进一天的口径，从第 1 天开始挑战，第 2 次尝试通关记第 3 天，第 10 次记第 11 天。

用户另行确认正式失败沿用现有恢复规则：恢复初始补给、牌组和护甲，保留累计天数和关键日志进度；失败不获得通关节点。只有明确确认重新开始游戏才清空整份进度。

## 流程与原生界面

开局日志 → 选择进入档位 → 地图探索。

成功返营时自动清点带回物资并推进一天，记录通关次数并回到门前营地。正式失败经黑场转场推进一天、保留安全箱物资与已完成任务，恢复初始血量与起始牌组后回到营地。

重试、阅读日志、选择档位、查看仓库和读档不额外过天。门前营地直接展示探索进度与任务书页，取消每日消耗及风险确认。入场费、战斗体力、搜刮和携带规则继续按焦土迷宫规则执行。

原生 JournalScreen 显示开局日志，保留资源身份的 DayTwoScreen 现在显示后续关键日志，不再表示固定第 2 天终点。标题使用日志记录日期，正文来自配置。失败页属于探索反馈，不登记为每日剧情日志。

## 内容配置与扩展

统一内容源为 `assets/resources/data/journals.json`：

```json
{
  "id": "labyrinth-cleared",
  "title": "沉灯归路",
  "body": "该节点的固定文案。",
  "conditions": [{ "milestone": "map-cleared:stamina-expedition", "count": 1 }],
  "prerequisites": ["departure"]
}
```

同条日志的进度条件必须全部满足，前置日志必须全部已经触发。count 是累计次数下限，日期不参与条件。每个 ID 在一份游戏进度中只登记一次；前置以已触发判断，不要求已阅读。多条同时解锁时按依赖顺序进入队列，阅读不改变触发日期。

当前事件为 campaign-started 与 map-cleared:<scenario.id>。新增现有事件的文案、次数条件和日志依赖，只需修改内容数据；新游戏事件由对应规则模块在真实进度变化处调用 JournalRules.record。UI、渲染帧和存档读取不提交进度事件。配置拒绝重复 ID、缺失前置、循环依赖与无效次数；发布后保持 ID 稳定。

## 代码与存档

- `assets/game/core/content/JournalCatalog.ts`：格式、内容校验与配置快照。
- `assets/game/core/systems/JournalRules.ts`：进度累计、条件、去重、触发日期及阅读队列。
- `assets/game/core/systems/ShelterRules.ts`：返家、成功过天、提交通关事件和修复，由 SettlementRules 移动并保留原 .meta UUID。
- `assets/game/core/SurvivalGame.ts`：生命周期、失败恢复、教学例外和规则委派。
- `assets/game/application/GameSession.ts`：continue-journal、retry、start 和自动保存，移除 finish-day。
- `assets/game/core/state/GameState.ts`、`assets/game/infrastructure/SaveRepository.ts`：v2 状态/存档，保存 milestones 和 journalEntries，同时保留随机、背包和战斗进度。
- `assets/game/presentation/GameDirector.ts` 在创建会话前通过原生 resources.load 加载日志 JSON；GameRenderer、ShelterSummaryModel 和 UiActionRouter 只负责界面及输入。

旧 v1 校验后迁移：探索中继续原节点；旧返家状态补记完成地图并过一天，取消未支付的每日费用；旧 day2 终点转为可继续整备，不重复过天或重播完成记录。历史已支付费用不退款。旧正式失败补记一天，旧教学失败仍第 1 天。当前版本缺失进度字段不会通过存档校验。

当前地图仍使用现有 A/B 内容。日志系统可扩展不等于新增地图、完整主线或新失败惩罚已经制作。本次保持人物与动画资源，技术验证不替代用户最终视觉认可。

## 2026-11-17：当前工作区合并与归档

适用工作区：C:/Users/Knock/Desktop/The end；时区 Asia/Shanghai。上文 D:/qsrizhi/emberwatch 和 OpenViking 不可用描述是来源分支执行时的历史状态。当前 main 已合并日志规则与原生角色/架构改进；本轮重新检查 OpenViking，可保存时更新原 URI 并回读，结果见 docs/merge-resolution-20261117.json 和同步状态文件。

## 2026-11-20 新版卡组接续

正式焦土迷宫使用 `ashen-labyrinth@1` 与 `schemaVersion: 6`（2026-12-11 起；v5 存档读取时自动升级）。成功返回时，仓库先收下背包与安全箱的物资卡，随后回到门前营地兑换物资点、学习技能、购买遗物或直接选档出发。每次出发恢复初始血量与固定初始卡组，保留已累计的天数、通关次数、已完成任务及仓库。旧卡组模式仍可按当前修复费整备。

`assets/game/core/systems/ShelterRules.ts` 处理返家和物资卡兑换，`assets/game/core/SurvivalGame.ts` 在确认出发后重置本局战斗卡组。存档保留未读日志和已入库的物资卡。合并验收见 `docs/game-studios-evidence.json`。
