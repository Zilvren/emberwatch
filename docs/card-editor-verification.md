# The end 内容工坊验证记录

## 2026-12-30 · 双职业合并与存档隔离

The end · 已按用户确认的规则接入新版清档和 Git 忽略，完成本地技术验证。对照版本为 `main` 的 `af74975f` 和 `feat/20261223/mgq` 的 `d409bab1`。本次处理 15 个冲突文件。以下结果来自隔离的 Pink/Cocos Web Desktop 导出和临时浏览器，未使用玩家的实际存档。

- **工坊**　`npm run check:workshop` 通过，覆盖 31 张表和 10,435 个字段。`npm run test:workshop` 通过，逐张查看 207 条卡牌记录，检查 16 页、181 次标签访问和表格的草稿、保存及回读。共用起手开关与战士配方、魔术师开局罗盘与主动押注均保留。
- **游戏**　`tools/qa/professions-web.cjs` 通过。战士 9 张起手、57 种常规奖励，魔术师 12 张起手、72 种常规奖励。战士在战利品页打开合成再关闭，奖励保持原样。另用临时牌组验证两副连指拳套在背包、详情、牌堆及选牌时保留各自绑定的「左勾拳」和「招架」。取消选牌后再选可取回指定副本。实际接入见 `CardPrint.ts`、`RewardSelection.ts` 和 `VictoryControls.ts`。
- **进度**　`FourSuitSaves.ts` 只读取 v6。用两个分支各自生成并能读回的 v4、v5 进度和备份测试，正式启动后回到新营地，旧版的 12 个主档及备份键均清除。再次启动保留 v6，主档损坏可从 v6 备份恢复。`save=off` 不清理进度。工坊草稿、显示设置、音量和未来版本键保持不变。`git check-ignore` 命中本地存档、备份和原生数据库，测试样例 `tests/fixtures/classic-v1-save.json` 仍可跟踪。
- **回归范围**　构建、类型、架构、内容和资源检查通过。相关测试 185 项通过。全量 681 项中通过 642 项。按测试文件、用例名和报错比对，39 项失败里 14 项仅在合并前的 main 复现，5 项仅在功能分支复现，20 项在两边均复现。全量测试尚未通过。

本地证据见[双职业流程](../output/playwright/merge-20261230/professions/report.json)、[工坊回归](../output/merge-check-20261230/webshop3.log)、[存档清理与恢复](../output/merge-check-20261230/saves-browser.log)、[拳套与临时牌](../output/merge-check-20261230/instances.log)和[全量测试](../output/merge-check-20261230/full3.log)。

## 2026-12-26 · 魔术师自定义卡牌花色

The end · 用户确认新建魔术师牌可选择四种花色或无花色。已接入正式工坊与 Pink/Cocos Web Desktop。字段与交互见[使用说明](card-editor-usage.md)和[职业系统](designs/professions.md)。

- **新建与修改**  在运行中的工坊以 1440 × 900 和 390 × 844 查看。五个选项均使用正式骰面，默认问号骰。战士、全职业共用及物资类型会隐藏选择。自定义卡牌的详情页可重新指定花色，修改时同步更新预览，支持撤销。
- **保存与筛选**  `tools/qa/card-ownership-web.cjs` 在隔离副本中新建五张牌。磁盘分别读回 `null`、`♠`、`♦`、`♣`、`♥`。逐项匹配花色过滤结果与骰面序号。原生手牌中的红桃新牌显示正确，实际打出消耗 1 点体力并造成 3 点伤害。未向正式卡库写入测试牌。
- **规则与存档**  `tests/card-ownership.test.cjs` 核对同花色计数、当令费用抵扣、临时染色、回合恢复、自动打出、额外结算和读档。新牌不会阻止先前未使用它的魔术师对局继续。旧营地依照当时发布的卡牌清单核对，修改原有卡牌费用仍按规则不兼容处理。
- **回归**  一次并发导出造成中间记录被先行清理，随后独立导出成功。两层类型检查、架构与内容检查、474 项自动化测试和 `npm run test:web` 均通过。工坊实际打开 156 条记录，覆盖 16 页和 155 次分页访问。浏览器模拟尺寸不代表实体手机验收。

可查[新建窗口](../output/playwright/magician-suits-20261226/magician-create.png)、[窄屏](../output/playwright/magician-suits-20261226/magician-compact.png)、[卡面编辑](../output/playwright/magician-suits-20261226/card-ownership/magician-suit-edit.png)、[战斗截图](../output/playwright/magician-suits-20261226/card-ownership/magician-custom-run.png)、[五种花色读回与出牌报告](../output/playwright/magician-suits-20261226/card-ownership/report.json)、[构建与自动化测试](../output/playwright/magician-suits-20261226/build-and-node.log)和[完整浏览器日志](../output/playwright/magician-suits-20261226/web-full.log)。

## 2026-12-26 · 逐卡职业归属与新建流程

The end · 已在本地 Pink/Cocos Web Desktop 和运行中的工坊核对。本节记录职业改为逐卡配置后的状态，日期相同的下一节为此前双职业接入记录。数据和界面约定见[职业系统](designs/professions.md)与[使用说明](card-editor-usage.md)。

| 检查 | 结果 |
| --- | --- |
| 正式源数据 | 逐条比对 155 条记录。原编号、顺序、文案、数值、效果和奖励清单均保留。默认 74 条魔术师专属记录，75 条战士记录，2 种共用战斗牌和 4 种共用物资 |
| 已有卡 | 运行中的工坊逐条检查，155 条均有可操作的魔术师、战士、全职业共用选项。编号牌普通与升级版使用同一归属。临时副本把稳守改给战士、重击改为共用、旧麻绳改为战士专属。验证筛选、模板、牌池和搜刮物资 |
| 新建卡 | 11 种可选牌型均通过配置校验。分别创建魔术师攻击、战士格挡、共用攻击牌。测试加入奖励、设置份数、切换职业、撤销与重做、草稿刷新、保存、读回，以及 390 像素宽的共用模板切换 |
| 原生载入 | 测试副本每种新牌额外发放 3 张。魔术师得到自身新牌与共用牌，战士同理。原生战斗中魔术师新牌消耗 1 点体力造成 3 点伤害，战士新牌消耗 1 点体力获得 1 点格挡。共用记录仅写入一次。正式项目没有新增测试牌 |
| 规则与交付 | `tests/card-ownership.test.cjs` 覆盖跨来源归属、临时牌、普通牌结算、无骰编号牌的延迟选择、升级版、存档和旧数据读取。`npm run check:workshop` 覆盖 32 个文件、30 张逻辑表和 8266 个字段。两层 TypeScript 检查、原生导出及 468 项 Node 测试通过，无跳过。`npm run test:web` 整套通过，含 16 页和 155 次分页访问 |

证据在 `output/playwright/card-ownership-20261226/`。详见[已有卡选择器](../output/playwright/card-ownership-20261226/owner-inspector.png)、[新建窗口](../output/playwright/card-ownership-20261226/new-card-window.png)、[正式记录核对](../output/playwright/card-ownership-20261226/unchanged.json)、[运行中工坊](../output/playwright/card-ownership-20261226/live-report.json)、[创建与原生出牌](../output/playwright/card-ownership-20261226/card-ownership/report.json)、[构建与回归](../output/playwright/card-ownership-20261226/build-and-tests.log)和[浏览器日志](../output/playwright/card-ownership-20261226/web-complete.log)。

## 2026-12-26 · 职业、共用牌和模板

The end · Pink/Cocos Web Desktop。职业功能与工坊已接入。此节替代下方早期记录中关于保留卡牌、起手和投放的说明。规则见[职业系统](designs/professions.md)。角色造型为临时白模，本轮不作正式美术或平衡验收。

| 检查 | 已验证结果 |
| --- | --- |
| 共用引用 | `tests/professions.test.cjs` 核对 B1、B2 的普通与升级对象在两个职业的卡库中严格相同。隔离草稿把伤害、格挡改为 8、7，把张数改为 4、6，两职业发牌和实际出牌结果均同步。正式配置仍为 6 点伤害、5 点格挡，各 5 张 |
| 职业与保存 | 同一章节和地图，魔术师 12 张、战士 10 张，初始奖励分别 72 与 32 种。旧档缺失职业标识时恢复魔术师。检查错误专属牌、错误战斗状态、额外回合、双怪行动中途保存、武器临时牌和 30 种当前敌人 |
| 原生游戏 | `tools/qa/professions-web.cjs` 实际点选两职业、返回选角、出发、重新加载地图和战斗。选角与出发准备不列起手牌，战士无职业骰。2026-12-27 战士实测首战、营火升级、重载、继续探索、开门、战斗、裂隙撤离和次日改选魔术师。覆盖 1440 × 900、1024 × 768 与 896 × 414 的战士选角 |
| 工坊 | 155 条记录逐一打开。共用筛选 2 条，魔术师可见 76 条，战士可见 77 条，物资 4 条。验证职业模板、原画、升级版、独立排版、动效和战场站位。16 个页面检查 1440、1024、390 与 360 像素宽，另检查 153 次分页切换 |
| 校验与导出 | `npm run check:content`、核心与引擎类型检查、463 项 Node 测试和 `npm run test:web` 均通过。工坊检查 32 个文件、30 张逻辑表和 8 111 个字段。整套浏览器检查退出码 0 |

早期运行遇到并发导出期间文件暂缺、资源返回 503 和一次浏览器进程崩溃。`tools/qa/web-snapshot.cjs` 已扩展为整套检查固定同一份临时导出，验证期间另一次构建未打断读档。保存、回退和草稿运行使用隔离目录与浏览器上下文。未改写玩家存档。

证据位于 `output/playwright/professions-20261226/`。查阅[测试日志](../output/playwright/professions-20261226/verification-final.log)、[浏览器整套日志](../output/playwright/professions-20261226/pinned-web.log)、[双职业截图与报告](../output/playwright/professions-20261226/professions/report.json)、[工坊交互](../output/playwright/professions-20261226/workshop/result.json)、[模板与资源](../output/playwright/professions-20261226/workshop-world/report.json)和[共用牌链接](../output/playwright/professions-20261226/shared-live.json)。

## 2026-12-26 · 职业接入前的统一工坊记录

The end，Pink/Cocos Web Desktop。用户确认只有一款当前游戏，旧玩法退役，已有卡牌保留。以下为本轮技术验证和界面观察，正式视觉及日常使用体验仍由用户确认。2026-12-18 的旧工坊结果在后文留作历史记录。

| 核对项 | 本轮证据 |
| --- | --- |
| 项目数据 | `npm run check:workshop` 盘点 32 份源文件、30 张逻辑表，26 张可编辑。原生加载、历史怪物及编组、旧档外观快照受保护。静态表、运行时资源、存档和规则边界检查通过 |
| 卡牌 | 默认卡库 155 条，职业 76、保留 75、物资 4。逐张打开，核对普通和升级骰面、问号骰、物资分隔线、76 个插画格位和 9 张图集。保留牌不进入当前起手和奖励。实际职业起手 12 张、奖励 72 种 |
| 运行与持久化 | 从一份跨页草稿启动原生游戏，验证生命、打击伤害、卡名、怪物、遗物和玩家槽隔离。测试副本执行整批保存与备份还原、冲突合并、干净页面响应外部修改、撤销重做、无效数值拦截。旧书签无法切换玩法。历史营地继承及未结束旧旅程保留有回归样例 |
| 地图与资源 | 对照种子 17 的原生模型逐个核对 60 个节点、坐标、迷雾、门和实际背景。核对地表 9 幅、地下 1 幅。交换背景、地标、卡图、敌人形象，切换营地光照并设置怪物提示音，验证跨页和磁盘结果 |
| 页面 | 16 个主导航页面在 1440、1024、390、360 像素宽度检查。桌面与窄屏 131 次分栏访问检查遗留绑定、越界与资源加载。核对 73 个原生固定标签。检查普通游戏启动、手牌悬停、取消拖拽、牌堆、音效、恢复和当前职业流程 |

实现见 `tools/card-editor-server.cjs`、`tools/card-editor/registry.cjs`、`tools/card-editor/terrace.js`、`tools/card-editor/resources.js`、`tools/card-editor/project-validation.cjs`、`tools/check-workshop.cjs` 与 `assets/game/`。浏览器检查通过 `tools/qa/workshop-copy.cjs` 创建临时项目副本。界面支持生效范围见[使用说明](card-editor-usage.md)和[接入设计](card-editor-design.md)。

证据位于 `output/playwright/workshop-current-20261226/`。可查[工坊报告](../output/playwright/workshop-current-20261226/workshop/result.json)、[地图和资源报告](../output/playwright/workshop-current-20261226/workshop-world/report.json)、[游戏入口与交互](../output/playwright/workshop-current-20261226/result.json)、[职业流程](../output/playwright/workshop-current-20261226/four-suit/web-check.json)和[单元测试](../output/playwright/workshop-current-20261226/unit-delivery.log)。

界面观察发现卡面遗漏了骰子、地图沿用旧节点示意、资源从旧房间查背景、声音列出退役怪物、窄屏怪物列表遮挡编辑区。已逐项修正并复核。当前地图使用真实数据和原画生成可交互的横屏总览。编辑器不会复刻全部原生材质、风动和相机状态，游戏内效果通过原生运行核对。未发布或上传发行包。

最终数据与本机 Web 导出于 2026-12-26 核对。`node --test --test-concurrency=3 --test-reporter=tap tests/*.test.cjs` 通过 446 项，无跳过。工作区持续更新手牌交互期间，较早的 447 项统计已由本次结果取代。工坊当前接口与全部 32 份来源逐一比对，差异为零。职业牌原表、原有卡牌表、插画和图集绑定未被测试改动。

`npm run test:web` 的入口、交互、音效和工坊检查通过，最后一段遇到其他构建替换 Web 资源，返回 404。完整命令的这一次运行记为失败。构建完成后在最新导出上分别执行 `npm run test:workshop` 和 `npm run test:suits:web`，均通过。后者从 `tools/qa/web-snapshot.cjs` 创建的临时导出副本运行，执行 73 次交互、采集 39 张截图，未记录浏览器错误。工坊回归覆盖 9 张表一起保存和回滚到备份值、指向牌与非指向牌动效控制。脚本与输出见[整套运行日志](../output/playwright/workshop-current-20261226/web-all.log)、[工坊复跑](../output/playwright/workshop-current-20261226/workshop-delivery.log)、[原生游戏复跑](../output/playwright/workshop-current-20261226/web-recovered.log)。

**最终复核。** 2026-12-26 18 时 33 分，最新导出上重新执行完整的 `npm run test:web`，退出码 0。[最终整套运行日志](../output/playwright/workshop-current-20261226/web-delivery.log)覆盖正常开局、旧地址、手牌、声音、保存恢复、统一工坊、资源地图与当前职业流程，所有分项连续通过。证据目录里仍保留重跑前的失败日志，不能用它覆盖此次结果。

## 历史记录

2026-12-18 · 技术检查通过，完成桌面和窄屏的界面观察。最终视觉与工作流体验待用户确认。适用版本为当前工作区的 Pink/Cocos 4.0.0-beta.1。归档于 `viking://~/resources/projects/the-end/docs/card-editor-verification.md`。

实现入口为 `tools/card-editor-server.cjs`、`tools/card-editor/`、`tools/check-content.cjs`、`assets/game/core/content/`、`assets/game/infrastructure/GameContentLoader.ts` 和 `assets/game/presentation/dev/EncounterPreview.ts`。[使用说明](card-editor-usage.md) · [接入设计](card-editor-design.md)

## 2026-12-19 · 定稿帘布原生安装与数据分离

用户确认安装当前版本。网页与 Cocos 使用同一份 1152 × 1848 帘布图集，12 个布面帧与 4 个独立投影帧。帘形绑定由 `artwork.curtainShapes` 指定，裁区记录于 `artwork.curtainAtlas`，亮度与投影调节来自 `theme.curtains`，卡面尺寸和挂点仍由 `theme.layout` 管理。工坊「主题 → 帘布」支持实时调整和十二款对照。

- 内容检查、资产引用、类型与架构检查、Pink Web Desktop 构建通过。全量 296 项自动测试全通过，新增帘布校验样例后另跑 11 项创作规则测试全部通过。
- 原生十二款组件实机验证 12/12，包含物资卡；草稿试玩修改武器帘形为物资帘、亮度 1.31、投影浓度 0.42、X/Y 偏移 3/-2，实机读取对应新裁区、材质属性、影子 alpha 107 和位置，项目正式表修订号一致。
- 工坊浏览器 16 组检查通过，232 个数值控件、691 条文字、320 个颜色项均可访问。原生流程 18 组、257 条命令和 438 次画布输入通过。
- 默认网页前后帘布裁区像素对照平均 RGB 通道差约 0.62（0～255）。桌面与 390 像素视口验证通过。当前原生安装已完成，游戏内美术观感后续由用户验收。

[原生实战](../output/playwright/curtain-install-20261219/native-hand.png) · [原生十二款诊断](../output/playwright/curtain-install-20261219/native-12.png) · [原生数据验证](../output/playwright/curtain-install-20261219/native-12.json) · [工坊配置](../output/playwright/curtain-install-20261219/controls.png) · [工坊十二款](../output/playwright/curtain-install-20261219/web-templates.png) · [窄屏配置](../output/playwright/curtain-install-20261219/mobile-controls.png) · [工坊回归报告](../output/playwright/curtain-install-20261219/workshop-result.json) · [原生回归报告](../output/playwright/curtain-install-20261219/production-result.json) · [构建日志](../output/playwright/curtain-install-20261219/build.log)

## 2026-12-18 · 数值与文案自动联动

已接入本地工程并通过 `npm run verify:web`。本节取代下方旧版手工校对说明。[全量报告](../output/verification/2026-12-18T05-50-51-432Z/report.json) · [原生回归](../output/playwright/production-2026-12-18T05-50-51-432Z/result.json) · [工坊浏览器回归](../output/playwright/production-2026-12-18T05-50-51-432Z/workshop/result.json) · [本机逐卡结果](../output/playwright/value-links-20261218/live.json)

| 验证内容 | 结果 |
| --- | --- |
| 数据来源 | [字段清单](../output/playwright/value-links-20261218/binding-audit.json)含 53 处文案、33 种命名引用，合计 82 个引用位置。28 张卡共 45 处，营地 4 处、兼容路线 2 处、备用物资 1 处、界面文案 1 处。检查 13 张表中含汉字的文本，去除占位符后没有残留阿拉伯数字。专名中的中文数词按名称保留 |
| 真实联动 | 「翻找行囊」草稿上限从 10 调到 13，简述和详情、悬停与原生手牌同步显示 13。只有规则表待保存。已保存版本保持 10。测试还调整技能开场格挡、拾荒磁石、备用物资、拳法与蓄势，核对渲染、保存、重载和导入 |
| 旧文案与存档 | [迁移前后同种子对照](../output/playwright/value-links-20261218/save-parity.json)覆盖首领、撤离与失败，逐步比较 257 次状态，旧写新读 257 次、新写旧读 257 次均一致。默认卡牌文字仅翻找行囊由过时的 6 改成规则值 10，卡牌效果、起手和配方未变。更改卡牌伤害仍会触发兼容性检查 |
| 工程与引擎 | 内容、资源、架构、两项类型检查、Pink Web Desktop 导出、293 项测试通过。实际游戏 18 组检查，257 条命令和 438 次画布输入通过。构建器仍提示 Browserslist 数据较旧，未更新依赖 |
| 编辑界面 | 16 组浏览器检查，48 张截图。216 个登记数值、691 条文案与标签、320 个颜色项无缺项。原生标签逐项替换命中 67/67。桌面及窄视口、旧稿导入和冲突合并通过。正式入口另查 79 张牌，未发现未解析标记和输入溢出 |
| 资源范围 | 12 个预制体仅改动 33 个动态标签的 `_string` 占位文本，结构、布局和资源引用不变。已确认存在的旧生成脚本同步移除样例数值。实际值仍由界面组件按游戏状态投影 |

关键实现位于 `assets/game/core/content/{RuleText,CardText,WorldText,GameText}.ts`、`assets/game/infrastructure/RunSaveCodec.ts`、`tools/card-editor/{auto-links.mjs,value-fields.js,word-examples.js,proofread.js}`。回归入口为 `tests/value-text.test.cjs` 和 `tools/test-workshop-web.cjs`。自动识别只覆盖语义明确的短语，新句式与有歧义的数值可用「＋数值」选择来源。未测试全部自定义文案、手机真机或所有历史自建卡库。

[正式卡面](../output/playwright/value-links-20261218/live-hand.png) · [编辑与来源](../output/playwright/value-links-20261218/live-field.png) · [数值选择](../output/playwright/value-links-20261218/live-picker.png) · [联动查询](../output/playwright/value-links-20261218/live-list.png) · [10 与 13 的对照](../output/playwright/value-links-20261218/linked-limit-comparison.png) · [实际战斗手牌](../output/playwright/value-links-20261218/linked-limit-native.png) · [移动视口](../output/playwright/value-links-20261218/live-mobile.png)

归档沿用 `viking://~/resources/projects/the-end/docs/card-editor-controls-20261218/`。本轮结果为 `linked-workshop`、`binding-audit`、`save-parity`、`live` 和对应界面截图。

## 2026-12-18 · 13 表与 16 页早期记录

该阶段 `npm run verify:web` 全通过。[全量报告](../output/verification/2026-12-18T05-02-45-346Z/report.json) · [原生操作](../output/playwright/production-2026-12-18T05-02-45-346Z/result.json) · [工坊操作与截图](../output/playwright/production-2026-12-18T05-02-45-346Z/workshop/result.json) · [本机正式入口](../output/playwright/authoring-20261218/live-final.json)

| 检查项 | 结果 |
| --- | --- |
| 工程与规则 | 13 张数据表，79 张卡、6 条配方、21 种怪物、68 个房间。资源、架构、规则类型和引擎类型检查通过。`284/284` 项自动测试通过，含 `tests/authoring.test.cjs` 的换架、出牌周期、奖励、多组极值地图、存档、图集、分页和替换标记校验 |
| Pink 导出与原生操作 | Web Desktop 成功，构建时提示 Browserslist 数据较旧。原生回归 18 组，257 条游戏命令、438 次画布输入。普通入口、读取内容表、音效与配乐、首领、裂隙撤离、失败重试和读档通过 |
| 工坊 | 15 组浏览器检查、46 张截图，1440 × 900、1024 × 768、390 × 844、360 × 760 下 16 页均未检测到表单横向溢出。验证原生试玩、跨表保存、逐表备份、旧八表导入、撤销重做、重载、冲突和移动抽屉 |
| 输入覆盖 | `tools/test-workshop-web.cjs` 在页面逐项找到了 216 个登记数值参数、679 条文案与原生标签、320 个颜色项，未找到缺失控件或无效默认值。数值计数只包含 `tools/card-editor/authoring.cjs` 登记的通用参数，不含每张牌、配方、房间和怪物各自的表单 |
| 真实显示 | 独立改变文字、存档图标、手牌悬停、出牌时长、主题、首步、房间背景与对话，通过真实引擎组件、运行时数据和试牌伤害观察结果。原生静态标签在一次性预览中逐一换成唯一标记，67/67 在导出场景中找到，磁盘修订号不变 |
| 现有数据 | 本轮工作前的八张表逐字段核对，旧值未变化。正式 `cards.json` 与 `enemies.json` 文件逐字节一致，起手保留 4 张投石和 4 张护住要害。旧主题中部分历史尺寸改用实际原生显示值。正式美术、骨骼、场景和玩家进度未被网页改写 |

### 交叉检查

- [重构前后对照](../output/playwright/authoring-20261218/gameplay-parity.json)使用重构前的本地源码与同一套牌。种子 17 的首领线 116 步，33 的撤离线 121 步，19 的失败线 20 步。逐步检查游戏状态与命令结果，并让两个版本双向读档。共 257 步一致，240 个种子的默认地图一致。92 个卡面模型增加了 `keywordIds` 供展示逻辑识别语义，其他可见字段一致。此结果仅覆盖默认值与所选样例，调整稳定编号、槽位和上限仍可能影响旧存档。
- [地图压力检查](../output/playwright/authoring-20261218/map-sweep.json)采用 48、49、56、60、71、72 个节点，3 和 4 条首领分支，原值与两端极值各 80 个种子，2,880 张均通过真实地图存档校验，起始区都有战斗。1,840 张未放满营火预算，预算受可用低危地点限制，预览显示实际数与预算。
- [逐行核对](../output/playwright/authoring-20261218/authoring-coverage.json)覆盖 79 张牌、21 个物种、68 个房间与 6 条配方。网页控件、卡名和已有默认卡面未检测到缺项或裁切。实际本机服务逐一核对 53 项图标绑定，供选图集含 56 枚图标。
- [原文差异](../output/playwright/authoring-20261218/copy-review.png)集中在「翻找行囊」。简述与详情写着上限 6 张，`limits.combat.handLimit` 为 10，`CombatRules.ts` 按后者抽牌。该阶段保留原数据。后续已切换为 `{handLimit}`，见文首最新验证。
- [原生标签复核](../output/playwright/authoring-20261218/native-labels.json)首次发现工作台和入场弹窗包含额外宿主，12 条文案未写入。`LabyrinthInterface.ts` 改为先定位宿主内的预制体，保留直挂节点和同名标签的序号。已将全量替换测试加入工坊回归。同时修复了快捷搜索回车触发颜色选择器的问题，冲突测试等待实际合并界面出现后再检查行数。

### 可视复核

[卡牌主界面](../output/playwright/authoring-20261218/live-cards.png) · [卡面排版](../output/playwright/authoring-20261218/live-layout.png) · [拳法组合](../output/playwright/authoring-20261218/live-combos.png) · [文案](../output/playwright/authoring-20261218/live-texts.png) · [图标选择](../output/playwright/authoring-20261218/live-controls.png) · [换图](../output/playwright/authoring-20261218/live-artwork.png) · [试听](../output/playwright/authoring-20261218/live-sound.png) · [动效](../output/playwright/authoring-20261218/live-motion.png) · [窄屏](../output/playwright/authoring-20261218/live-mobile-layout.png)

界面观察基于桌面 Chrome 和窄视口。没有覆盖手机真机、所有浏览器或断电情况下的跨文件替换。试听与动效节奏示意不能代替游戏内主观验收。现有美术定稿与待验收内容仍按项目美术规范区分。验证资料沿用 `viking://~/resources/projects/the-end/docs/card-editor-controls-20261218/`，其中 `live-layout`、`live-controls`、`live-combos`、`live-texts`、`live-sound`、`live-motion`、`live-artwork`、`live-mobile-layout` 为本轮界面观察。

## 早期八表版本记录

`npm run verify:web` 在 2026-12-18 02:09 至 02:15（Asia/Shanghai）完成。[全量报告](../output/verification/2026-12-17T18-09-11-891Z/report.json) · [原生浏览器结果](../output/playwright/production-2026-12-17T18-09-11-891Z/result.json) · [工坊验证与截图清单](../output/playwright/production-2026-12-17T18-09-11-891Z/workshop/result.json)

| 检查项 | 结果 |
| --- | --- |
| 配置、资源、架构、核心和引擎类型 | 全通过。工坊首次检查读取 8 张表、79 张牌、6 条配方、21 种怪物、68 个房间 |
| 自动测试 | 273/273，含 `tests/workshop.test.cjs` 新增 10 项。覆盖第八张表替换失败后逆序回滚、修订冲突、无关表保护、图集帧、试牌隔离、修改首领房间后的原生规则与存档往返 |
| Pink 导出 | Web Desktop 构建成功，构建器报告 Browserslist 的 caniuse-lite 数据已过期。未升级引擎依赖 |
| 既有原生回归 | `tools/test-production-web.cjs` 完成普通启动、卡库和怪物分表、音效与音乐、种子 17 首领、33 裂隙和 19 战败。257 条对照命令、438 次画布输入，报告错误列表为空 |
| 内容工坊 | `tools/test-workshop-web.cjs` 通过 10 组浏览器检查，记录 32 张图。覆盖 1440×900、1024×768、390×844、360×760 的 11 页表单宽度，含抽屉选牌、快捷键、恢复、冲突选择、备份、导入和导出 |
| 本地正式数据 | 工坊测试的所有写入均使用临时副本。正式卡库另有一次独立保存，已保留最新 8 张起手。怪物、章节、遭遇和生成地图的文件摘要与工作前一致。营地、上限和奖励表新增可调参数，原有字段数值未改 |

## 起手配置变更与复测

首轮 [01:53 的验证](../output/verification/2026-12-17T17-53-34-870Z/report.json) 启动时，卡库为 5 张投石、4 张护住要害、1 张蚀血。01:55 检测到独立保存。与该次备份逐项对比，投石由 5 张调为 4 张，蚀血从起手移出。卡库仍保留蚀血定义。新一轮按这一版八张牌构建并验证，前后卡库文件摘要一致。

复测时，旧脚本中 7 项依赖特定洗牌、固定牌数或弃选战斗牌的操作。现在 `tests/ashen-labyrinth.test.cjs` 只在需要原蚀血起手的机制和十七层兼容路径中固定该组输入。`tests/shelter-summary.test.cjs` 按当前配置逐张核对返营后的起手。`tests/fixtures/campaign.cjs` 在缺少初始蚀血的情况下，会通过真实奖励命令选取低费直接攻击。现行主线没有注入旧牌组、强制胜利或跳过双怪读档。种子 17 的旧操作跳过所有战斗奖励会战败，新操作获得重击后可通关。此结果仅验证给定种子的可玩流程。

## 验证如何判定

1. 在独立的八表副本同时调牌、改图、改起手、配方、怪物、双怪分位生命、营地、房间、地图和限制。故意令回合抽牌超过手牌上限，确认保存被拦截。改回合法值，查看八表差异。保存前后分别核对所有磁盘文件和备份。
2. 在「试牌」给沉锚搭配追击和基础躲避，对手选独眼石巨人。通过原生画布点击出牌和目标，实际扣血 19，体力从 5 减到 3。附加镇静 4，按当回合上限实际生效 3 层。切到「试玩此怪物」后恢复完整起手配置，验证临时手牌不会串入下一次试玩。
3. 八表草稿进入灰灯蛾首战。核对初始生命 39、56 节点、灰灯蛾生命 26 和普攻 6、沉锚起手 3 张、每回合抽 3 张、体力 5、基础伤害 19、指定盾矛插画、备用物资价值 7 与战胜奖励 9。均为临时测试值。试玩后没有写文件或备份。显式保存后生成八份备份，重读一致。
4. 在另一轮测试中同时运行两份不同的临时快照，核对初始生命和物资点、怪物生命与奖励、起手数、备用物资价值互不干扰。重复编组修改一行血量，另一行即时同步。验证外部文件变动与草稿可按字段合并。
5. 此次早期测试中「翻找行囊」的简述和详细描述仍写 6 张，手牌上限配置为 10 张。实测校对显示两条建议且不会自动改写。接受建议后可撤销。校对仅处理可识别的数字短语。

## 界面观察与边界

[改版前](../output/playwright/workshop-20261218/before.png) · [新版卡牌页](../output/playwright/workshop-20261218/current/studio.png) · [手机宽度](../output/playwright/workshop-20261218/current/live-390.png) · [怪物方案](../output/playwright/workshop-20261218/current/live-enemies.png) · [掉落分布](../output/playwright/workshop-20261218/current/live-drops.png) · [地图预览](../output/playwright/workshop-20261218/current/live-extraction.png) · [原生试牌](../output/playwright/production-2026-12-17T18-09-11-891Z/workshop/trial-hand.png) · [更改记录](../output/playwright/production-2026-12-17T18-09-11-891Z/workshop/changes.png)

通过 7460 本机入口只读遍历 79 张卡的表单、21 种怪物、68 个房间和 6 条配方。修复长文本被裁和衍生牌名跨行拆分后，1440×900 下未发现标题和效果容器越界。极长文案仍会折叠，完整文字可在「说明」查看。桌面主编辑页同时显示当前牌、常调数值和卡库选中行。奖励池宽屏为五列，390 像素为两列。地图图标调整了深色背景下的对比度。网页使用已选帘形预览，稀有与罕见两色尚待原生成品验收。窄屏结果来自桌面 Chrome 的视口测试，未覆盖手机真机或所有浏览器。跨文件替换有失败恢复和备份，不能保证断电原子性。

首轮界面与浏览器记录归档目录为 `viking://~/resources/projects/the-end/docs/card-editor-controls-20261218/`。归档中的首轮截图用于对照，本轮 13 表验证见文首的最新报告。

---

<details>
<summary>2026-11 历史记录，旧入口和旧规则仅供追溯</summary>

## 2026-11-27 · 类型搜索、奖励与插画控件

《The end》已在 Edge 桌面 1440×900 与窄屏 390×844 复核。运行页面来自 `tools/card-editor/`。实际验证了类型别名「武器」匹配「装备」、名称与类型组合、键盘选择与 Escape 关闭、窄屏候选列表滚动及卡牌页和配方页切换。桌面用鼠标点击整行和键盘 Space 改变奖励状态，权重字段随之显示。插画通过名称下拉框选取，变更后中栏画面更新。

临时牌库实际完成两次保存并核对数据。重载后「盾矛」的奖励、权重与插画一致。另验证了焦土迷宫发现组的勾选保存。浏览器运行时异常为 0。编辑器接口与规则专项测试 7 项通过，`invalid install does not replace the last valid catalog` 在本次改动前后均失败。

[桌面编辑页](../output/playwright/card-editor-controls-20261127/editor-desktop.png) · [焦土迷宫发现牌组](../output/playwright/card-editor-controls-20261127/editor-discovery.png) · [窄屏类型搜索](../output/playwright/card-editor-controls-20261127/editor-type-mobile.png)。截图归档并回读核对于 `viking://~/resources/projects/the-end/docs/card-editor-controls-20261127/`。

## 2026-11-27 · 奖励池页与插画缩略图

《The end》已实装并复核。Edge 1440×900 下每行五张整卡，390×844 下每行两张。滚轮只滚动卡牌区域，章节下拉框和保存入口留在上方。实际点卡面、用 Space 切换、筛选加入状态、切页和重载均通过。用临时牌库验证了焦土迷宫及合成探索的设置分别写入和恢复。卡牌编辑页的插画缩略图随所选插画实时更新，「备用插画」显示下拉框选择的素材。

Pink/Cocos Web Desktop 构建、类型和架构检查通过。种子 17 原生试玩从搜刮点抽出了临时配置中逐卡选中的三张牌。清空名单并保存后，重新出发到同一地点可直接领取物资。本机工坊已加载单一奖励池校验。本轮全量测试 183 项通过，16 项失败名在改动前的提交使用同一份牌库能复现。

[桌面奖励池](../output/playwright/reward-pool-editor-20261127/reward-pool-desktop.png) · [滚动后](../output/playwright/reward-pool-editor-20261127/reward-pool-scrolled.png) · [窄屏](../output/playwright/reward-pool-editor-20261127/reward-pool-mobile.png) · [原生试玩](../output/playwright/reward-pool-editor-20261127/reward-pool-native-discovery.png) · [插画缩略图](../output/playwright/reward-pool-editor-20261127/selected-illustration-thumbnail.png)。五张截图已归档并回读核对于 `viking://~/resources/projects/the-end/docs/reward-pool-editor-20261127/`。

## 2026-11-27 · 怪物动作编辑页与原生战斗

《The end》已复核。Edge 在 1440×900 与 390×844 检查了怪物切换、上下移、移除、新增、循环起点、伤害编辑和恢复默认。用临时牌库保存灰灯蛾，重载后核对配置。实际从门前营地进入悬灯窄道，开场为蓄势，接下来伤害预告依次为 4、2、4，依次结算后的玩家血量为 10、6、4。截图和输入都来自 Pink/Cocos Web Desktop。

类型检查、原生构建、架构检查和 7 项定向测试通过。定向测试覆盖配置更改后读回旧战斗、暂缓不推进动作及空奖励池。全量为 182 通过、18 失败。16 条与奖励池页验证时一致，另外两条单独复现于当前执灯人落地素材的 Spine 测试。

[桌面编辑页](../output/playwright/monster-actions-20261127/monster-actions-desktop.png) · [窄屏编辑页](../output/playwright/monster-actions-20261127/monster-actions-mobile.png) · [开场蓄势实机图](../output/playwright/monster-actions-20261127/monster-actions-native-prepare.png)。截图归档于 `viking://~/resources/projects/the-end/docs/monster-actions-20261127/`。

## 2026-11-27 · 焦土迷宫单一奖励池与工坊试玩

《The end》正式地图为焦土迷宫。工坊奖励池页只列出焦土迷宫牌，保留整卡网格、纵向滚动和加入状态筛选。卡牌编辑右栏和奖励池页直接编辑 `labyrinth.discoveryPool`。各页「试玩游戏」都打开焦土迷宫。

用临时牌库在 1440×900 Edge 实测。新增一张普通抽牌卡，在右栏加入奖励池。从奖励池页确认名单后保存，从配方页点试玩进入焦土迷宫。种子 17 的裂口料斗给出这张候选，点选并领取后入本趟牌组。临时存盘保留 33 张旧版卡牌的原投放标记。四项地图与奖励规则回归通过。

[正式奖励池界面](../output/playwright/only-labyrinth-rewards-20261127/labyrinth-pool-desktop.png) · [新牌搜刮候选](../output/playwright/only-labyrinth-rewards-20261127/labyrinth-new-card-reward.png)。截图归档于 `viking://~/resources/projects/the-end/docs/only-labyrinth-rewards-20261127/`。

## 2026-11-28 · 焦土迷宫 23 张牌迁移

《The end》已实装。单一奖励池实机显示 23 张已加入牌。种子 17 在裂口料斗抽到粗制长矛、废钢短刃和屠龙宝刀，领取粗制长矛后加入本趟牌组。在独立战斗存档中实际验证了双武器选择、取消时体力保留、重载后确认替换，以及盾矛从下回合生成四张临时牌。

23 张牌逐一通过出牌检查，8 项定向测试通过。原生构建、类型与架构检查通过。完整测试 186 项通过，17 项失败名称与迁移前相同。结构化证据见 `docs/game-studios-evidence.json` 的 `ashenLabyrinthCardMigration20261128`。截图归档于 `viking://~/resources/projects/the-end/docs/labyrinth-migrated-cards-20261128/`。

## 结果

| 检查 | 实际结果 |
| --- | --- |
| 规则与接口 | 40 / 40 通过，包含原有 32 条规则与 8 条配置/效果/服务测试 |
| COCOS 构建 | web-desktop 成功，temp/card-editor-build.log |
| 网页新增、刷新持久化、复制、删除 | 实际浏览器操作通过 |
| 新卡在游戏中生效 | 真实 COCOS 对局扣费 2，敌人护甲 6 → 3；卡面显示伤害 3 |
| 修改在游戏中生效 | 同一 ID 改名、费用 1、伤害 4；新对局扣费 1，敌人护甲 6 → 2 |
| 固定搜刮奖励 | 使用新卡 ID，地图提示也读取新卡名称 |
| 删除在游戏中生效 | 删除并保存后，新对局不再携带该 ID |
| 引用保护 | 重复 ID、删除系统牌、直接删除固定奖励被拦截 |
| 保存可靠性 | 非法配置不改磁盘，旧修订号返回 409，上一版备份内容一致 |
| 检索与适配 | 名称搜索、效果筛选、390 像素宽度无水平溢出 |
| 独立游戏回归 | A、B 两条路线走到第 2 天，B 路线含失败重试及确认修复后的每日缺口 |
| 浏览器异常 | 各流程 pageerror 为 0 |
| 清理 | 测试牌已删除，原始八张定义与固定奖励恢复 |

完整记录：output/card-editor-verification.json。截图：output/playwright/card-editor-*.png。浏览器驱动：tools/browser-card-editor.js.txt；规则和接口测试：tests/card-editor.test.cjs、tests/survival.test.cjs。

</details>
