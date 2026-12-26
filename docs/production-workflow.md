# The end 开发与交付流程

## 2026-12-26 · 内容和工具同时交付

The end 已确认只有当前游戏。修改内容时同步检查 `tools/card-editor/registry.cjs`、专用编辑页、全部配置、跨表校验与原生加载。新增 JSON 在登记前阻止通过 `npm run check:workshop`，该命令已接入内容检查与构建。已登记表的字段自动进入通用编辑器，专用页面和行为语义仍需开发与测试。普通 Web 导出前后记录配置摘要和运行资源状态，记录留在 `temp/workshop-build/`。

## 既有四面骰检查

新增 `npm run check:suits`、`npm run test:suits`、`npm run balance:suits -- 256`，分别检查四张规则表、聚焦回归与战斗录数。`npm run check:content` 同时检查原有表和四面骰表。`npm run build:web` 使用原生 Pink 导出及项目级桌面视口设置，完成后用 `npm run test:suits:web` 验证新局。新分支触点与场景证据见[验证记录](four-suit-verification.md)。

2026-12-26 · [职业系统](designs/professions.md)的回归入口为 `tests/professions.test.cjs`、`tools/qa/professions-web.cjs` 和 `npm run test:workshop`。改共用牌时检查两种职业的原生卡面、同一份草稿、持久化和两套排版。测试证据索引见[工坊验证记录](card-editor-verification.md)。

调整卡牌所属职业时，连同 `tests/card-ownership.test.cjs` 和 `tools/qa/card-ownership-web.cjs` 核对已有卡牌修改、三种归属的新建、存读档、普通和升级版模板、战斗牌池与物资池。工坊回归使用隔离副本，测试牌不写入正式项目。

`npm run test:web` 由 `tools/qa/web-snapshot.cjs` 在启动时复制一份完整的本地 Web 导出。正常游戏、工坊草稿和职业流程均从这份临时副本加载，结束后清理。这样另一轮 Pink 导出替换资源时，读档和换页仍使用本轮的脚本与图集。工坊正常运行仍读取项目文件和当前导出。

2026-12-18，适用于 Pink/Cocos 4.0.0-beta.1 项目。状态为本地工程流程已接入，玩法、画面和发行决策仍需单独确认。归档于 `viking://~/resources/projects/the-end/docs/production-workflow.md`。

## 如何选检查

日常工作优先查变更所属模块。文档更新无需启动游戏。完整浏览器流程用于明确需要整体验收的场合，按需运行，普通构建与规则检查都不会自动执行完整试玩。

| 工作场景 | 命令 | 必须看到的结果 |
| --- | --- | --- |
| 修改数据或规则，机器没有 Pink | `npm run verify:core` | 表间引用与模块边界通过，无 DOM、无引擎类型的严格编译通过，核心回归通过 |
| 日常集成和合并前 | `npm run verify` | 增加原生 UUID、预制体与脚本绑定、引擎类型检查、全部自动测试 |
| 只复核内容工坊，已有最新 Web 构建 | `npm run test:workshop` | 整套配置的隔离副本、卡牌与骰面、角色、怪物和场景、原生启动、跨页保存、撤销、恢复、冲突合并及四种宽度 |
| 验收一段可玩流程 | `npm run verify:web` | 增加真实构建、普通入口、工坊保存、音效、首领通关、撤离、战败和读档 |
| 定位某个故障 | `npm run check:content`、`npm run check:assets`、`npm run check:architecture` | 能从失败信息找到具体表、资源或导入路径 |
| 测量逻辑会话与保存开销 | `npm run measure:core` | 得到预热后九组样本和每次操作的中位耗时。此命令不测渲染和磁盘 |

使用锁文件执行 `npm ci`。本轮环境为 Windows、Node 24.19.0、TypeScript 5.9.3 和 Playwright 1.62.1。后两者仅作开发依赖。核心检查不依赖用户机器上的引擎缓存。完整检查读取 `.pink/settings.json` 指定的 SDK 及 `temp/tsconfig.cocos.json`。新检出项目先用 Pink 打开并完成原生导入，或先执行 `npm run build:web` 生成引擎声明。引擎路径可由 `PINK_EXECUTABLE` 指定。Web 验证找本机 Playwright Chromium、Chrome 或 Edge，也接受 `PLAYWRIGHT_CHROMIUM_EXECUTABLE`。缺少浏览器时可单独运行 `npx playwright install chromium`。

`verify-project.cjs` 每次创建 `output/verification/<时间>/`。`report.json` 记录版本、分支、工作区状态、命令、退出码、耗时和日志位置。失败停止后续步骤，防止拿旧构建冒充新结果。浏览器证据在同一时间标记的 `output/playwright/production-<时间>/`。检查使用本机随机端口、独立浏览器上下文和工坊副本，退出时清理测试副本。实际存档和正式数据文件不参与写入试验。

工坊回归由 `tools/test-workshop-web.cjs` 驱动。单独运行时查看 `output/playwright/workshop/result.json`。完整 `verify:web` 会在本次浏览器证据目录下生成 `workshop/result.json` 和对应截图。规则测试见 `tests/workshop.test.cjs`、`tests/authoring.test.cjs` 和 `tests/value-text.test.cjs`。新增可编辑字段时核对 `tools/check-content.cjs` 与 `tools/card-editor/authoring.cjs` 的结构校验，确认网页有入口、原生侧有消费点、存档往返可用，旧草稿不会覆盖缺失字段。用 `phrases`/`say` 读取的插值文案须保留 `{0}` 等位置标记。使用方法和恢复步骤见[内容工坊](card-editor-usage.md)。

### 为什么有两次类型检查

纯规则检查用 `tsconfig.rules.json`，按 ES2022 类字段初始化顺序检查，库限定为 ES2015，避免核心模块暗中读取浏览器。实际游戏沿用项目引擎的编译目标。两种检查共同覆盖了 Pink 导出和旧版测试转译顺序不同的风险。构造参数参与计算的字段应在构造函数中显式赋值。一次真实的存档初始化故障在旧检查中被漏过，已能用 TS2729 复现并拦截。

普通 Web 构建先核对表和原生资源，构建后再以项目的严格设置复查。引擎自带静态检查会筛选日志，无法替代项目类型检查和真实启动。首次导入新增资源时保留 Pink 分配的元数据，再提交对应源文件。

## 从变更到验收

| 阶段 | 要作的决定 | 可交付物 |
| --- | --- | --- |
| 需求和范围 | 玩家遇到什么问题，哪些值和体验必须保留，哪些想法待审 | 一句话目标、一条可复现路径、可观察的验收条件 |
| 风险验证 | 先验证最容易失败的假设，例如读档兼容、目标选择、资源是否能挂载 | 固定种子或最小独立测试，记录失败基线 |
| 可玩片段 | 从营地开始，经过一次有后果的选择，回到稳定可保存状态 | 通过真实输入走完成功、取消及相关失败分支。需要视觉验收时附原尺寸画面和计时证据 |
| 内容生产 | 在所属数据表改动，严格检查 ID、范围和资源引用 | 数据、校验、回归、受影响的说明同时更新。修订冲突时不覆盖其他编辑者 |
| 合并评审 | 核对差异范围、代码边界、数据与存档迁移、原生引用 | `npm run verify` 报告，涉及实际运行路径时附 `verify:web` |
| 发布准备 | 确认目标硬件、性能预算、崩溃恢复、素材授权和回退方式 | 逐平台结果、构建标识、备份及回退验证。Web Desktop 通过只支持该平台的本地结论 |

每次变更只处理实现所需的层。固定几何、资源和动画使用原生 Scene、Prefab、Animation、Spine 与原来的 `.meta`。普通构建执行只读预检和导出，不运行布局生成或素材制作脚本。

## 按改动类型评审

**文案数值**。同一个数值只维护在规则或卡牌效果中。在工坊文案字段选择「＋数值」，用命名引用绑定，例如 `{handLimit}`。验证时改变来源值并观察卡面、悬停、实例化后的原生手牌和保存文件，还原后核对兼容存档。旧稿迁移按短语含义处理，勿按数值相等批量替换。

**调表**。先查[数据所有权](architecture.md#数据分离)。修改已有值时保持稳定 ID，检查单位、取值范围、空池、重复 ID 和引用。数组重排可能改变同种子的抽样。默认值和工坊覆盖值分别核对。不要用覆盖正式配置的方式做实验。

**新增能力**。先定义输入、合法条件、取消条件、状态变化和结算顺序，再加命令及最小操作接口。决定谁写状态、谁只查询、谁处理效果。战斗重入、双目标、暂缓、死亡和刷新需要专门用例。表里存数据，分支行为由类型明确的代码实现。原有普通攻击可以调表，全新规则先评审。

**存档**。判断变化属于当前运行态、可丢弃的表现态还是持久态。涉及旧数据时保留真实样例，跑旧写新读、新写旧读和中途失败。未知版本必须保留。校验主档损坏恢复、备份写入失败和重复加载不重复结算。跨文件保存可做失败回滚，进程突然终止时仍应检查工坊备份。

**画面和声音**。确认视觉焦点和有效热区，至少看 1440×900 与 1024×768。复核常态、行动、弹层、取消和减少动态效果。音频事件数、播放速率和音量上限可以自动核对。流畅度、角色观感和听感需要实际观察，技术检查不自动赋予艺术认可。设置 `THE_END_RECORD_MOTION=1` 后运行 `npm run verify:web` 可在抽弃牌用例保留无声画面录像，声音证据单列在报告中。

**清理**。先查源码、动态路径、原生 UUID 与子资源、制作工具和历史存档。清理无消费者的旧生成物时同步处理其元数据。仍承担模板职责的结构先抽至工具目录。历史取证脚本不能用于证明当前正式流程。工具或脚本的文件名相同也不能替代对实际入口的检查。

## 可复核的依据

- [Unity Learn 的实时制作周期](https://learn.unity.com/course/job-seeker-s-guide-to-learning-unity/tutorial/the-real-time-production-cycle) 与 [Unity、USC 的项目课程](https://connect-prd-cdn.unity.com/20200623/154ce98c-6cd9-4c85-ae1c-e411e2899810/Unity%20%2B%20USC%20Games%20Unlocked%20Course%20Toolkit.pdf) 说明了前期验证、可玩片段、制作和迭代测试。本项目把这些阶段落实到上述交付物。
- [Unity 的数据与逻辑分离实践](https://unity.com/how-to/separate-game-data-logic-scriptable-objects) 和 [Epic 的数据驱动玩法](https://dev.epicgames.com/documentation/unreal-engine/data-driven-gameplay-elements-in-unreal-engine) 提供共享定义、行结构和稳定引用的思路。这里用 TypeScript 契约、JSON 表及不可变快照。
- [Epic 数据验证](https://dev.epicgames.com/documentation/en-us/unreal-engine/data-validation-in-unreal-engine) 提供按项目定制校验的做法。引擎资源检查依据 [Cocos 元数据](https://docs.cocos.com/creator/3.8/manual/en/asset/meta.html) 和 [动态资源加载](https://docs.cocos.com/creator/3.8/manual/en/asset/dynamic-load-resources.html)，针对本机 Pink 版本通过导出和真实启动确认。
- [微软游戏无障碍指南](https://learn.microsoft.com/gaming/accessibility/guidelines) 和 [动态效果与视觉干扰](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117) 用作体验复核参考。这里没有作认证结论。

实际执行入口为 `package.json`、`tools/verify-project.cjs`、`tools/check-*.cjs`、`tools/test-production-web.cjs`、`tools/qa/` 与 `tests/`。
