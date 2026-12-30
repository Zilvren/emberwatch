# The end 游戏架构

## 2026-12-26 · 当前游戏与内容工坊

`GameDirector`、`GameSession` 和 `SurvivalGame` 均以 `FOUR_SUIT_SCENARIO` 开局。游戏只注册 `ashen-labyrinth@5`，存档键为 `the-end.run.four-suit.v6`。旧书签参数不会切换玩法。退役章节的样本只由 `tests/fixtures/archived-cards.cjs` 在隔离测试中注册，用于保留卡牌与存档验证。

**2026-12-30 · 用户确认新版从新档开始，玩家存档不进 Git。** 正式启动时，`assets/game/infrastructure/FourSuitSaves.ts` 只加载 v6 槽，并删除 `the-end.run.v1`、`the-end.run.four-suit.v1` 至 `v5` 和它们各自的 `.backup`。即使旧档可读，也不继承旧营地或进行中的探索。再次启动可继续 v6 进度。新主档损坏时仍可恢复 v6 备份。旧键删除失败会提示并在下次启动重试。工坊试牌和 `save=off` 不加载或清理玩家进度。测试见 `tests/four-suit-campaign.test.cjs` 和 `tools/qa/professions-web.cjs`。

`UiState.selectedProfession` 暂存选角。确认出发时 `GameSession` 将 `profession` 和已选的随行遗物交给 `SurvivalGame.start`。出发免费，栏位解锁由独立命令确认并保存。`ContentRegistry.professionContent` 根据本趟职业提供牌组、奖励池和拳法索引。两套内容视图共用不可变的卡牌定义，B1、B2 和升级版保持对象身份。`Professions.ts` 读取每张牌的 `profession` 字段决定可用范围和模板，`CardViewModel.ts` 接收查看者职业。同一份规则也用于工坊预览。详见[职业系统](designs/professions.md)。

卡牌来源格式与职业归属分开处理。`CombatRules.ts` 根据牌的实际效果执行普通结算或调用 `SuitCombat.ts`。魔术师牌组可使用新建普通牌。战士在持有带后续选择或延迟效果的无花色编号牌时，通过 `Battle.cardEffects` 保留结算进度，`Battle.suit` 仍只用于魔术师。`BattleSaveValidation.ts` 校验各自的回合与未完成选择，`SaveValidation.ts` 按本趟职业校验获得的牌和奖励。

2026-12-26 · 自定义魔术师牌使用 `CardTypes.ts` 中的 `CardSuit` 与 `SUITS`，与编号牌共用同一套花色取值。`SuitCards.customSuitPrint` 读取自定义卡牌的印刷信息。`SuitCombat` 复用当令、付款、染色、复制和重放流程，通过 `SuitPorts.customEffect` 调用现有卡牌效果队列。读取存档时用本次载入的定义核对自定义牌记录，无需另建卡号或复制卡表。

`SurvivalGame` 按章节选择不可变内容视图，顶层规则类继续通过端口协作。战斗命令由 `CombatRules` 交给 `SuitBattleFlow`，后者绑定 `SuitCombat` 的玩家事件与 `EncounterEngine` 的怪物反应。命令结束后续算任务、待选项、已行动敌人、骰面与实例牌状态保存在 `Battle`。UI 读取 `GameReadModel` 与纯查询。四张新增表、预览与独立存档详见[重做设计](designs/four-suit-rebuild.md)。

适用项目为 The end，Pink/Cocos 4.0.0-beta.1。更新于 2026-12-26。当前状态为工程实现，产品改动另行评审。归档于 `viking://~/resources/projects/the-end/docs/architecture.md`。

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

`assets/game/` 仅放脚本及对应元数据。`tools/check-architecture.cjs` 校验模块方向与 JSON 所有权，Web 和 Windows 构建前均执行。`core` 和 `application` 只可读取玩法和共享文案。界面和图集由表现层读取，历史存档兼容数据与运行时加载入口归基础设施层。

[内容工坊](card-editor-usage.md)以 `tools/card-editor/registry.cjs` 归集当前项目表。32 份文件组装为 30 张逻辑表。26 张可以编辑，4 张用于载入和历史校验。普通构建使用项目文件，工坊运行以相同的导出程序载入隔离草稿。

| 数据所有者 | 内容 | 生效时间 |
| --- | --- | --- |
| `assets/resources/data/cards.json` | 自定义牌、旧卡与物资。`labyrinth.warriorExtras` 沿用兼容字段名，提供额外初始数量，`labyrinth.discoveryPool` 提供奖励候选。`labyrinth.starter` 配置战士共用牌的初始张数 | 按每张牌的所属职业筛选 |
| `assets/resources/data/enemies.json`、`assets/config/gameplay/encounters.json` | 历史校验数据，工坊不提供编组编辑入口 | 当前战斗只用职业怪物 |
| `assets/config/gameplay/suit-enemies.json`、`suit-traits.json` | 怪物、战斗奖励数量、机制、遭遇阶段阈值、各层编组与双怪顺序 | `SuitEnemies.ts` 生成实际定义并校验 |
| `assets/config/gameplay/camp.json` | 基础体力、随行栏位费用、技能、遗物、任务、对话和展架分页 | 出发时选带已解锁栏位内的遗物 |
| `assets/config/gameplay/chapter.json` | 章节身份、初始资源、节点与地表名称、可续玩的旧路线 | 构建时导入。旧路线仅用于存档和回归 |
| `assets/config/gameplay/extraction.json` | 生成参数、房间角色映射、战斗房间顺序和旧图绑定 | 构建时导入。几何和拓扑算法由 `ExtractionMap.ts` 拥有 |
| `assets/config/gameplay/rewards.json` | 危险度、权重曲线、候选数、搜刮区间与战斗牌概率、物资品质与出闪率、材料倍率和备用物资 | 构建时导入 |
| `assets/config/gameplay/limits.json` | 体力与手牌、镇静、暂缓、蚀血、蓄势、掩护、武器槽、连击组合与候选、换气、警示、库存容量 | 构建时导入。涉及存档合法性的变更要有兼容测试 |
| `assets/config/text/texts.json` | 运行时文案与原生静态标签 | 构建时导入，`GameText.ts` 处理规则文案，`InterfaceText.ts` 处理界面文案与静态标签 |
| `assets/config/presentation/artwork.json` | 房间背景、地图图集、插画别名、技能图、遗物和动态控件图标 | 构建时导入，仅引用已接入的资源 |
| `assets/config/presentation/sound.json` | 音量、录音、过渡、合成短音和入场绑定 | 构建时导入，玩家静音偏好保留独立 |
| `assets/config/presentation/motion.json` | 手牌、出牌、镜头手势、提示和过场 | 构建时导入，不保存到玩家进度 |
| `assets/config/presentation/theme.json` | 卡面排版、按钮与状态栏、分页大小、主题色与分组件颜色 | 展示层导入，规则层不依赖界面主题 |

工坊与当前游戏共享同一目录和草稿。编号牌、探索和怪物机制由 `assets/config/gameplay/` 下的 `four-suit-cards.json`、`suit-expedition.json`、`suit-enemies.json`、`suit-traits.json` 提供。职业遗物规则在 `starting-relics.json`。规则层通过稳定 ID 关联内容。营地和出发由 `EntrySelection` 持有原生控件，`DepartureFolio` 只依赖绘制所需的控件接口。

### 美术与工具

- `assets/config/presentation/` 按功能维护营地、地图、战斗 HUD、战斗风动、站位、光照、遗物、动效、声音与主题。主题在原生场景中仍使用原有 UUID。经典卡牌和备用物资分别按 ID 从 `classic-card-art.json`、`spare-parts-art.json` 取图与颜色。四面骰从主题读取花色。表现层的 `CardAppearance.ts` 统一选择回退图和颜色。
- `assets/config/catalogs/` 中，`card-atlases.json` 记录每个图集的卡牌编号、行列、输出尺寸、边距与分隔纹参数。游戏、工坊、烘焙工具和发布检查共享同一份数据。`actor-atlases.json` 记录主角和敌人裁区，`media-directories.json` 记录房间、地图与声音的资源目录。按场景或会话分别管理加载、复用和释放。
- `assets/config/loading/bundled-tables.json` 为工坊和 `GameContentLoader.ts` 提供动态表路径。声音目录由 `media-directories.json` 提供，音轨和录音文件名由 `sound.json` 提供。资源审计检查声音文件和原生导入类型。
- `tools/config-paths.cjs` 维护表名和路径。工坊通过 `tools/card-editor/appearance.cjs` 将分开的数据投影到原有页面。写入比较规则与外观两份原文，按变化分别落盘，备份保留可导入的完整逻辑表。任一写入失败时尝试回滚。自定义临时目录不会修改项目外观表。
- `assets/compatibility/` 放仍供兼容场景、评审或生产使用的 08 角色和旧卡图集。正式场景、Prefab 或动画引用的部分随依赖进入主包。移动资源应保留整个导入单元及其 `.meta`，不能仅凭当前画面是否可见删除。

`tools/check-content.cjs` 将待提交数据放入隔离模块图，按组合后的引用和限制校验。`tools/card-editor/authoring.cjs` 从原生文案调用推导占位符要求，复用数值控件约束，检查对话、图集与音频引用。运行游戏时，`tools/card-editor/preview.cjs` 为本次响应中的全部静态 JSON 模块提供候选值。`GameContentLoader` 按同一编号读取卡牌和怪物，两份都通过校验才安装。已安装的内容索引和已注册章节均为不可变快照。编辑草稿、生成地图、牌实例、当前血量和随机数进度分别持有。工坊始终隔离玩家存档。详见[工坊接入](card-editor-design.md)。

`RuleText.ts` 只替换已登记的全局值与传入参数。`CardText.ts` 与 `WorldText.ts` 分别投影卡牌和营地、路线字段。工坊存储源模板，`CardCatalog.runtimeCardDefinitions` 生成独立的玩家可读卡库。已加载的战斗保留启动时快照，编辑器中下一次运行游戏绑定当前草稿。按钮数值从命令界面的状态传入，不依赖标题里的数字顺序。

效果算法、命令语义、存档格式和稳定 ID 的解释仍由 TypeScript 管理。增加全新能力时要同时交付规则、数据校验、预告、存档与测试。修改表内已有参数时无需修改执行分支。美术以原生资源为准，`presentation/IllustrationCatalog.ts` 解析地图与房间资源。`tools/check-dynamic-assets.cjs` 根据各功能配置核对动态图、特效、牌号覆盖、怪物裁区和原生导入。

## 存档边界

1. `GameSession` 只在修订号改变时提交检查点。读档、取消和失败命令由回归测试检查。战斗中不同敌人的行动之间保存 `pendingEnemy`，避免前排重复结算。
2. `SaveValidation.ts` 依次核对章节、库存、阶段、场内卡牌与奖励，地图和战斗各由独立文件校验。地图按已保存拓扑验证连通性、边、区域和访问记录，不能拿新版生成器覆盖玩家的老地图。
3. `RunSaveCodec.ts` 负责 v5 输入、v6 输出、内容指纹和完整性校验。历史存档可通过 `gameplayHash` 验证规则，排除卡牌描述、标识色和插画。保留 `rulesHash` 与 `catalogHash` 供旧读档器使用。没有新字段时按旧格式比对，`assets/config/compatibility/classic-v1.json` 提供当时发布的卡牌编号与外观，旧营地不校验后来新增的卡牌。新的规则指纹不匹配时禁止回退。魔术师的自定义牌按存档中的本局牌组、奖励池与相关效果校验。新增一张旧旅程无法获得的牌，不影响该旅程读档。已入本局的牌改花色仍会触发规则不匹配。旧版仍可读 `catalogHash`，解码旧档兼容迁移前的卡库前缀，并继续校验携带的物资重量和拳法卡。名称、身份、实际卡牌效果改变仍受保护。校验和用于发现损坏，不能证明防篡改。旧图所需的两个空侵蚀字段只在写盘时生成。超过 2,000 步时将早期访问压成节点索引并附在存档外层。新版完整还原，旧版可继续最近 2,000 步。旧版再写盘会丢失更早的轨迹。 新存档记录 `profession`。现行版本中没有该字段的旧进度按魔术师恢复。校验允许共用牌进入两个职业的牌组，拒绝跨职业专属牌和战斗状态。
4. 正式游戏由 `FourSuitSaves.ts` 向 `SaveRepository.ts` 指定主档键和对应的 `.backup`。存档槽代次、章节版本和序列化格式分别管理。只有有效主档才可覆盖备份。相同字节可复用上次验证，外部修改过的内容必须重验。当前槽遇到不支持的版本或不兼容的配置时保留原档，直到明确重开。
5. 普通存档不含 Cocos 节点、贴图、音频实例、未完成动画或已经播放的战斗事件。历史存档解码用于兼容性测试，正式启动不会扫描旧槽恢复进度。
6. `GameDirector.ts` 通过 `sys.localStorage` 持久化。浏览器按来源隔离，原生端由引擎管理 `jsb.sqlite`。`.gitignore` 排除本地存档目录、按键名导出的主档和备份、原生数据库及日志。`tests/fixtures/classic-v1-save.json` 是固定回归样例，随代码维护。

## 维护与评审

新增一个规则模块时，先定义它需要读写的字段和对外操作，再在 `SurvivalGame` 装配。新增一条命令必须通过穷尽分发检查。新增一个表字段必须验证类型、合法范围、跨表引用和旧存档。随机玩法由显式种子驱动。`Math.random()` 与 `Date.now()` 的直接调用不得出现在核心规则内。

见[开发流程](production-workflow.md)、[系统清单](game-systems.md)、[验收记录](vertical-slice.md)与[体验评审](designs/ui/ux-review.md)。历史重构和验证保留在同目录的 `*-verification.json` 及 Git 历史中。
