# The end 内容工坊设计与接入

2026-12-26 · 用户已确认游戏和工坊的范围。本地 Pink/Cocos 工程已接入，具体界面交互和数值需要使用反馈。归档于 `viking://~/resources/projects/the-end/designs/card-editor.md`。

## 交付约定

项目只有当前这一款游戏。工坊首页、卡面、配置校验和「运行游戏」以同一组原生数据为准。魔术师和战士共享一份营地进度、同一张地图和同一组怪物。旧卡默认用于战士，旧章节入口保持撤下。新增和修改游戏内容时同步更新工坊。详见[职业系统](professions.md)。

普通游戏由 `GameDirector.ts`、`GameSession.ts` 和 `SurvivalGame.ts` 启动 `FOUR_SUIT_SCENARIO`。旧书签的 `campaign=classic` 或 `cards=live` 不再选择旧玩法。正式存档交给 `FourSuitSaves.ts`。历史营地数据通过 `RunSaveCodec.ts` 验证后转换，进行中的退役旅程不在当前游戏中续玩。源槽保留。历史章节、存档和重播的回归样例位于 `tests/fixtures/`，不打入游戏。

## 数据和控件

`tools/card-editor/registry.cjs` 盘点 `assets/config/**` 与 `assets/resources/data/**`。每个登记项给出显示名、分组、专用编辑页、物理来源、说明和只读属性。`tools/config-paths.cjs` 提供共用路径。`appearance.cjs` 通过稳定 ID 将卡牌和备用物资各自的外观与规则配对，写回时重新拆分。当前共 32 个源文件、30 张逻辑表，26 张可编辑。历史怪物、历史编组、旧档外观快照、原生加载契约只读。历史校验表不作为玩法页面展示。

| 领域 | 正式来源与受控入口 |
| --- | --- |
| 卡库 | `four-suit-cards.json` 维护编号牌和升级，`cards.json` 维护旧卡、新建牌和物资。两张表均以 `profession` 指定魔术师、战士或全职业共用。`card-ownership.js` 统一选择器、筛选、张数和可用奖励。`four-suit.js` 与 `cards.js` 保留各自的牌效编辑器，引用同一归属规则 |
| 新建花色 | `tools/card-editor/card-ownership.js` 用正式分隔纹图集生成五个单选项，默认问号骰。`cards.js` 在新建时保存花色，`four-suit.js` 和 `inspector.js` 分别负责卡库筛选与字段编辑。普通魔术师战斗牌的 `suit` 由 `CardCatalog.ts` 校验，编号牌继续使用原印刷规则 |
| 牌面 | 原生和工坊共用 `Professions.ts`、`SuitCards.ts`、`SuitFace.ts` 与 `CardViewModel.ts`。共用牌根据查看职业选择模板。`theme.layout` 供魔术师与物资使用，`theme.warriorLayout` 独立保存战士排版。比较、预览、拖动和还原操作使用该职业对应的字段 |
| 角色 | `suit-expedition.json`、`starting-relics.json`、`camp-presentation.json`、`starting-relic-art.json` 共同提供职业与出发信息。`CampClassSelection.ts` 在运行时读取资料文字。战士临时形象来自已有角色图集。魔术师立绘与背景为原生资源引用，换图还须同步原生预制体 |
| 战斗 | `suit-enemies.json` 管理怪物名称、行动、战斗候选数量、物资、前期场数与编组。`suit-traits.json` 管理机制、引用和封格坐标。`SuitEnemies.ts` 校验字段与怪物关系，双怪顺序对应前后手 |
| 世界 | `camp.json`、`chapter.json`、`extraction.json`、`rewards.json`、`limits.json` 提供共用地形、营地、奖励及上限。初始生命、初始物资、紧急档体力、营火治疗和罕见牌概率直接编辑职业实际来源 |
| 场景与资源 | `terrace.json`、`battle-breeze.json`、`battle-hud.json`、`shoulder-composition.json`、`shoulder-lighting.json`、`actor-atlases.json` 和 `media-directories.json` 由全部配置页按路径组织。`texts.json`、`motion.json`、`theme.json`、`artwork.json` 与 `sound.json` 另有专用页面 |

`inspector.js` 遍历可见表的原始字段，按布尔、文字、数字、颜色、已知枚举等生成控件。分组和分页避免一次渲染整套风动与图集数据。新增字段自动进入路径检索。卡牌机制、怪物行为、稳定标识、图集生产及原生节点仍由对应代码与原生资源保证，修改说明不会产生新机制。

## 页面与实际数据的对应关系

- `terrace.js` 复用 `ExtractionMap.ts` 的种子与地形生成，调用 `createExtractionProgress`、`buildParchmentMapView` 和 `mistPixels`。横屏图标来自 `terrace.json` 的 24 格图集，开局迷雾与全部揭示使用不同的进度副本。分区叠层仅供编辑定位。竖屏地图仍使用对应的原生素材。
- `resources.js` 和 `IllustrationCatalog.ts` 按同一位置判定战斗与奖励背景，地表 9 幅、地下 1 幅。`ShoulderComposition.ts` 根据视口和角色裁区生成主角与对手站位。工坊显示静态构图，原生着色器与背景动态在实际游戏中核对。
- `RuleText.ts` 使用 `suit-expedition.json` 的主角生命、初始物资、紧急体力和恢复量，使用 `suit-enemies.json` 的前期场数。主角与遭遇、奖励与文案、怪物与提示音共用同一份实际配置。移除旧怪物的无效入场关联，不对新怪物擅自启用音效。
- 资源页的编号插画格位、怪物形象、地标格位和战场分配采取交换操作。旧卡和自定义卡的外观仍通过原表引用。`currentPath` 将已退役或被当前版本覆盖的配置从编辑入口、检索与联动结果中排除。原有校验数据随文件保留。
- 命令行服务通过 `live-server.cjs` 检测工坊脚本、配置清单和控件契约变化。变更后重新装配本机处理程序，保留已运行的快照。没有待保存改动时页面会重新载入。存在草稿时提示先保存。数据变更仍由修订检查和合并流程处理。

## 草稿、保存与运行

`editor.js`、`workshop.js` 和 `review.js` 管理整批草稿、撤销重做、会话缓存、导入导出、按字段对照、冲突合并和备份恢复。卡牌按稳定编号识别。结构变化会要求人工核对。`studio-sync.js` 定时及窗口聚焦时检查项目修订号。干净的页面在不影响编辑时重新载入，脏草稿进入合并流程。

- `GET /api/studio` 与 `GET /api/workshop` 返回同一套逻辑表、修订号和写权限。旧的 `/api/four-suit` 只投影其中四张表，共用校验和备份。
- `POST /api/validate` 与 `POST /api/inspect` 先把改动与磁盘版本组成整批候选，使用 `project-validation.cjs`、`check-content.cjs` 和 `check-suit-content.cjs`，在隔离模块中核对规则、交叉引用、图集、裁区、媒体目录和原生加载。
- `PUT /api/studio` 只提交有变化的表。`catalog-store.cjs` 在替换前检查修订并重读依赖。先备份，再写同目录临时文件，依次替换。部分失败时逆序回滚。`GET /api/backups` 列出本地批次，载入只形成新草稿。没有跨进程数据库锁，断电或外部编辑器同时覆盖文件后需要复核。
- `POST /api/studio/run` 使用当前 Web 导出和已校验的整批快照，从营地运行同一游戏。`preview.cjs` 精确替换本次 HTTP 响应中的静态 JSON 模块，`GameContentLoader.ts` 从同一编号读取动态表。启动时不写玩家存档，已启动的游戏不会中途换数据。种子和定向遭遇仅供调试及自动验证。工坊不改导出文件。
- `GET /api/studio/status` 分开报告项目修订、登记问题与 Web 构建状态。`build-status.cjs` 在构建前后核对配置内容摘要及脚本、场景、预制体和主要素材的大小与修改时间。核对记录写入 `temp/workshop-build/`。没有匹配记录显示未核对。该记录不保证其他导出目录、安装包或发布环境与工程一致。

## 同步更新

新增配置必须登记用途、原生消费者、可写范围和测试。`npm run check:workshop` 比对文件清单、原生 JSON 引用、字段路径、整批校验与职业卡两种印刷版。新表未登记时检查失败。它已接入 `npm run check:content` 和原生构建前检查。专用控件与字段语义仍需人工维护。执行 `npm run test:workshop` 验证真实页面、配置读写、草稿与原生导出。`tools/qa/workshop-world.cjs` 还会按游戏模型逐节点比较地图、检验资源跨页联动、核对技能与怪物相关入口并遍历各分栏。配置文件的编辑与浏览器离线演示均不替代美术验收。

2026-12-26 · `npm run check:workshop` 同时比较每条归属与原生定义、升级版、初始张数、战斗候选和物资候选。`tools/qa/card-ownership-web.cjs` 在临时项目副本中修改现有牌，创建三种归属的新牌，覆盖撤销、恢复草稿、保存回读、两个职业的实际发牌和出牌。

[使用说明](card-editor-usage.md) · [验证记录](card-editor-verification.md) · [项目架构](architecture.md)
