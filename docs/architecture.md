# The end 游戏架构

## 2026-12-20 · 四面骰分支

`GameDirector` 在组合根选择 `FOUR_SUIT_SCENARIO` 与 `FourSuitSaves`。常规 Web 新旅程走 v2。兼容模式和旧工坊试牌显式使用 v1。历史程序接口直接构造 `SurvivalGame` 或 `GameSession` 保留旧章节默认参数，测试新章节时显式传入 `FOUR_SUIT_SCENARIO`。

`SurvivalGame` 按章节选择不可变内容视图，顶层规则类继续通过端口协作。战斗命令由 `CombatRules` 交给 `SuitBattleFlow`，后者绑定 `SuitCombat` 的玩家事件与 `EncounterEngine` 的怪物反应。命令结束后续算任务、待选项、已行动敌人、骰面与实例牌状态保存在 `Battle`。UI 读取 `GameReadModel` 与纯查询。四张新增表、预览与独立存档详见[重做设计](designs/four-suit-rebuild.md)。

适用项目为 The end，Pink/Cocos 4.0.0-beta.1。更新于 2026-12-18。当前状态为工程实现，产品改动另行评审。归档于 `viking://~/resources/projects/the-end/docs/architecture.md`。

## 先看一次操作

玩家在地图点击一扇石门。第一次点击只改变 `UiState.selectedGateEdgeId`，查询层返回预览。取消时没有游戏命令，也没有存档写入。确认后才执行 `breach-gate`。同一扇门已经打开时，规则拒绝重复操作。成功后公开新区，原地不动，下一次移动仍需玩家选择。

```mermaid
flowchart LR
  Input["原生按钮或手牌"] --> Router["UiActionRouter"]
  Router -->|游戏命令| Session["GameSession"]
  Session --> Root["SurvivalGame"]
  Root -->|装配所需操作| Rules["独立规则模块"]
  Rules -->|有限写权限| State["本局状态"]
  State --> Read["GameReadModel 与只读查询"]
  Read --> Renderer["GameRenderer 和原生组件"]
  Session -->|修订变化| Port["RunPersistence"]
  Repository["SaveRepository"] -.实现.-> Port
  Repository --> Codec["RunSaveCodec"]
  Codec --> Disk["主档和有效备份"]
  Tables["JSON 数据和不可变定义"] --> Root
  Tables --> Codec
```

图中实线表达一次操作的数据流。源码导入另由 `tools/check-architecture.cjs` 从 TypeScript 语法树和转译结果检查。比如上图中的回调会触发奖励，但战斗源码没有引用奖励类。

## 谁可以做什么

下表路径相对于 `assets/game/`。人看所有权，脚本检查跨层导入，类型系统限制可写字段。

| 位置 | 职责 | 边界 |
| --- | --- | --- |
| `presentation/GameDirector.ts` | 组装引擎、资源加载、会话、输入及演出，销毁时解绑 | 唯一从表现层引入具体基础设施的入口。正式 URL 不公布调试对象 |
| `presentation/ui/UiActionRouter.ts` | 按钮、选择、拖放、弹层与命令转换 | 只接收会话的 `view` 和 `execute`。临时选择、焦点、拖拽、门预览不进存档 |
| `application/GameSession.ts` | 命令穷尽分发、合成操作互斥、检查修订号、保存 | 持有私有游戏实例。只认 `RunPersistence` 接口，无法导入具体存储器 |
| `core/SurvivalGame.ts` | 装配一局，连接系统，控制出发、重开和失败的跨系统顺序 | 只有这里可导入顶层 `*Rules.ts`。按构造函数参数和具名回调追踪流程 |
| `core/content/` | 数据契约、表校验、章节注册、内容快照、地图生成 | 不依赖可变规则执行器。算法保留在代码，房间和参数在表中 |
| `core/state/` | 可序列化数据、各域校验、战斗事件类型 | 不依赖规则执行器。`CombatEvents.ts` 描述短期事件，`GameState.ts` 不保存这些事件 |
| `core/queries/` 与 `core/GameReadModel.ts` | 地图预览、意图与伤害、背包格位、深只读视图 | 不能引入规则执行器，界面也没有对规则类的直接依赖 |
| `infrastructure/` | Pink 资源、工坊 HTTP、存档编解码和存储读写 | 不访问展示对象，不决定价格、掉落、胜负和返营条件 |

### 七个顶层规则模块

| 模块 | 负责的工作 | 如何与外部协作 |
| --- | --- | --- |
| `ExplorationRules` | 入场校验、移动、开门、房间、休息、进深与旧图续玩 | 通过 `ExplorationPorts` 请求开战、收取搜刮、检查伤害来源及两种返营 |
| `CombatRules` | 战斗阶段、费用、行动队列、敌方轮次、胜负 | 通过 `CombatPorts` 只取出战牌、创建卡牌 ID、报告胜负。战斗不写物资和奖励 |
| `RewardRules` | 奖池、稀有度、候选与领取 | 通过 `RewardPorts` 取得奖励深度、请求入包、暂留或结束节点。拿不到可写地图和背包 |
| `InventoryRules` | 建立牌组、容量、格位、拾取和移位 | 自己检查是否可放入并执行放置。没有修改钱包或路径的权限 |
| `ShelterRules` | 技能、商店、兑换、返营入库和遗物消耗 | 使用营地数据，不能写任务收据 |
| `SynthesisRules` | 合成材料、配方、奖励倾向与一次撤销 | 通过局部造卡回调取成品。撤销只针对当前修订 |
| `TaskRules` | 按任务 ID 去重、按剩余容量实发及记录 | 只接收物资点和任务收据 |

`RuleContext.ts` 规定各模块需要的状态。共享状态有类型边界，没有运行时进程隔离。系统间协作仍然存在，回调执行顺序由装配入口决定。`CombatActionQueue`、`DamagePipeline`、`EnemyTurn` 和 `FistCombat` 是战斗内部实现。不要把每个纯计算拆成服务或把同步结算改成全局广播。

## 数据分离

13 张表均可通过[内容工坊](card-editor-usage.md)编辑。下表中「构建时导入」描述正式导出的行为。工坊试玩会将同一快照绑定到一次独立启动，无需为每次数据调整重新构建。

| 数据所有者 | 内容 | 生效时间 |
| --- | --- | --- |
| `assets/resources/data/cards.json` | 卡牌、可选插画帧、效果参数、基础牌组、发现池、配方 | 工坊可直接试玩草稿，独立构建需重新导出 |
| `assets/resources/data/enemies.json` | 生命、普攻、重击、动作序列、循环起点及双怪分位血量 | 基础行与 `override` 可分别编辑，恢复默认只移除覆盖项 |
| `core/content/encounters.json` | 怪物 ID、名称、演员 ID、奖励、编组、权重、首步和切换条件 | 构建时导入 |
| `core/content/camp.json` | 入场档位、技能、遗物、任务、对话和仓库分页 | 构建时导入。档位顺序与原生按钮对应 |
| `core/content/chapter.json` | 章节身份、初始资源、节点与地表名称、可续玩的旧路线 | 构建时导入。旧路线仅用于存档和回归 |
| `core/content/extraction.json` | 生成参数、房间角色映射、战斗房间顺序和旧图绑定 | 构建时导入。几何和拓扑算法由 `ExtractionMap.ts` 拥有 |
| `core/content/rewards.json` | 危险度深度、权重曲线、候选数、搜刮区间、材料倍率和备用物资 | 构建时导入 |
| `core/content/limits.json` | 体力与手牌、镇静、暂缓、蚀血、蓄势、掩护、武器槽、连击组合与候选、换气、警示、库存容量 | 构建时导入。涉及存档合法性的变更要有兼容测试 |
| `core/content/texts.json` | 运行时文案与原生静态标签 | 构建时导入，`GameText.ts` 和 `LabyrinthInterface.ts` 在原生组件中应用 |
| `core/content/artwork.json` | 房间背景、地图图集、插画别名、技能图、遗物和动态控件图标 | 构建时导入，仅引用已接入的资源 |
| `core/content/sound.json` | 音量、录音、过渡、合成短音和入场绑定 | 构建时导入，玩家静音偏好保留独立 |
| `core/content/motion.json` | 手牌、出牌、镜头手势、提示和过场 | 构建时导入，不保存到玩家进度 |
| `assets/ashen-labyrinth/interface/theme.json` | 卡面排版、按钮与状态栏、分页大小、主题色与分组件颜色 | 展示层导入，规则层不依赖界面主题 |

`tools/check-content.cjs` 将待提交数据放入隔离模块图，按组合后的引用和限制校验。`tools/card-editor/authoring.cjs` 从原生文案调用推导占位符要求，复用数值控件约束，检查对话、图集与音频引用。工坊试玩时，`tools/card-editor/preview.cjs` 为本次响应中的 11 个静态 JSON 模块提供候选值。`GameContentLoader` 按同一编号读取卡牌和怪物，两份都通过校验才安装。已安装的内容索引和已注册章节均为不可变快照。编辑草稿、生成地图、牌实例、当前血量和随机数进度分别持有。试牌使用无存档会话的独立内容，正式存档适配器的内容优先。详见[工坊接入](card-editor-design.md)。

`RuleText.ts` 只替换已登记的全局值与传入参数。`CardText.ts` 与 `WorldText.ts` 分别投影卡牌和营地、路线字段。工坊存储源模板，`CardCatalog.runtimeCardDefinitions` 生成独立的玩家可读卡库。已加载的战斗保留启动时快照，编辑器中下一次原生试玩绑定当前草稿。按钮数值从命令界面的状态传入，不依赖标题里的数字顺序。

效果算法、命令语义、存档格式和稳定 ID 的解释仍由 TypeScript 管理。增加全新能力时要同时交付规则、数据校验、预告、存档与测试。修改表内已有参数时无需修改执行分支。美术以原生资源为准，`presentation/IllustrationCatalog.ts` 单独登记动态加载路径。

## 存档边界

1. `GameSession` 只在修订号改变时提交检查点。读档、取消和失败命令由回归测试检查。战斗中不同敌人的行动之间保存 `pendingEnemy`，避免前排重复结算。
2. `SaveValidation.ts` 依次核对章节、库存、阶段、场内卡牌与奖励，地图和战斗各由独立文件校验。地图按已保存拓扑验证连通性、边、区域和访问记录，不能拿新版生成器覆盖玩家的老地图。
3. `RunSaveCodec.ts` 负责 v5 输入、v6 输出、内容指纹和完整性校验。自 2026-12-18 数值引用接入起，`rulesHash` 排除 `tag`、`text`、`summary` 等展示字段。旧版仍可读 `catalogHash`，解码旧档兼容迁移前的卡库前缀，并继续校验携带的物资重量和拳法卡。名称、身份、实际卡牌效果改变仍受保护。校验和用于发现损坏，不能证明防篡改。旧图所需的两个空侵蚀字段只在写盘时生成。超过 2,000 步时将早期访问压成节点索引并附在存档外层。新版完整还原，旧版可继续最近 2,000 步。旧版再写盘会丢失更早的轨迹。
4. `SaveRepository.ts` 使用 `the-end.run.v1` 和 `.backup`。只有有效主档才可覆盖备份。相同字节可复用上次验证，外部修改过的内容必须重验。损坏时尝试备份，遇到不支持的版本或不兼容的卡牌配置时保留原档，直到明确重开。
5. 普通存档不含 Cocos 节点、贴图、音频实例、未完成动画或已经播放的战斗事件。`v1–v4`、旧教学剧本和任意未知章节没有恢复支持。

## 维护与评审

新增一个规则模块时，先定义它需要读写的字段和对外操作，再在 `SurvivalGame` 装配。新增一条命令必须通过穷尽分发检查。新增一个表字段必须验证类型、合法范围、跨表引用和旧存档。随机玩法由显式种子驱动。`Math.random()` 与 `Date.now()` 的直接调用不得出现在核心规则内。

见[开发流程](production-workflow.md)、[系统清单](game-systems.md)、[验收记录](vertical-slice.md)与[体验评审](designs/ui/ux-review.md)。历史重构和验证保留在同目录的 `*-verification.json` 及 Git 历史中。
