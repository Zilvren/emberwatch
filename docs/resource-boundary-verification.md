# The end 资源、配置与代码边界核查

2026-12-25 · 已实施并通过本地 Web 回归。分支 `feat/20261223/mgq`，基于 `f09d52c` 和当前工作区中已有的未提交内容。范围为架构与资源管理，沿用游戏原有规则和美术选择。未操作真实玩家存档，未执行 Windows 原生构建或发布。

## 实施结果

- `assets/game/` 不再存放 JSON。30 份静态配置在 `assets/config/` 中按 gameplay、presentation、text、catalogs、loading、compatibility 分类。23 份原有配置随原始元数据迁移。规则执行、界面、加载与兼容读取的依赖权限由 `tools/check-architecture.cjs` 检查。出发页通过局部控件接口消除反向类型依赖。
- `assets/resources/data/` 的经典卡牌与敌人由 `GameContentLoader.ts` 加载。经典卡的颜色与图像引用、备用物资的外观分开存放。通过工坊合并后的 cards、enemies 和 rewards 与重构前解析出的表逐项一致。四面骰卡表未修改数值。
- 经典存档新增独立于外观的规则比对，保留 v6 原有比对字段，继续加载兼容的 v5 与 v6 数据。发行时的旧卡视觉字段只用于复原旧存档比对输入。修改颜色不会让新版规则指纹失效，改动实际费用或伤害仍受校验。未覆盖任意第三方改版的旧配置组合。
- `tools/card-editor/catalog-store.cjs` 按同一修订检查配对文件，按实际变化落盘，保留原逻辑表的备份和导出接口。模拟第二个文件被锁定时，第一个文件回滚成功。已有标识色在导入新主题时保留。四面骰工坊合法的无花色值不再触发空数字错误。
- 原生游戏、四面骰工坊、烘焙和发布检查读取共同的卡图清单。战斗角色裁区、房间与图标目录、声音目录、动态表路径均由对应配置提供。历史 08 角色及旧卡集离开强制打包目录后，原生引用决定入包内容。与 Git 基线核对的 96 份迁移元数据均一致，含子资源 UUID。

## 验证结果和边界

| 检查 | 结果 |
| --- | --- |
| `npm test`、`npm run typecheck:core`、Pink 类型检查 | 438 项通过，无跳过。两套类型检查通过 |
| `npm run build:web` | 成功。构建前检查 226 个 TS 文件、7 个顶层规则模块，跨规则直接引用和源码循环均为 0 |
| 资源与内容检查 | 875 份元数据、1,657 个 UUID、122 个原生对象图、65 张动态图片、5 个特效和 10 个音频文件通过。两个工坊分别校验 13 和 4 张逻辑表 |
| 原始存档交叉验证 | 经典和四面骰的营地、地图及经典战斗，共 5 份。新旧代码双向读取后游戏状态一致，四面骰两份存档在同一测试时间下字节相同。244 个默认卡牌展示模型一致 |
| 经典实机 | 首领、裂隙、失败路线通过，共 269 条命令、451 次输入。初次裂隙测试在移动期间读取了点击坐标，现等待相机停止后再读取，逐步状态断言未放宽 |
| 四面骰实机 | 73 次操作，8 次重载，39 张截图。覆盖营地、战斗、地图、奖励和保存恢复 |
| 内容工坊 | 16 个页面在 1440、1024、390、360 宽度检查，73 个原生静态标签完整。隔离验证草稿、试玩、保存、冲突、备份与旧版导入。另验 76 个卡牌格位、9 张图集字节、空数值拒绝、合法无花色牌保存，以及单改标识色不写玩法文件 |
| 离线生产 | `node tools/check-card-illustrations.cjs` 核对 76 张牌和已登记原画。隔离运行 `python tests/test_suit_paintings.py` 的 3 项测试均通过 |

完整浏览器流程在配置和卡牌拆分后运行。最后将音频和动态表的目录也接入清单，重新构建并定向复跑音频、工坊加载、卡图和四面骰测试。Web Desktop 目录从约 220.70 MiB 减至 190.27 MiB，resources 子包从 140.33 MiB 降至 99.61 MiB。按构建目录文件长度求和，实际下载量取决于服务器压缩和加载策略。

实现说明见 [项目架构](architecture.md)、[内容工坊设计](card-editor-design.md) 和 [原生资源规格](designs/production-asset-spec.md)。本地验证摘要在 `output/resource-separation-20261225/report.json`，实机报告在 `output/playwright/resource-separation-20261225-*`。先前的失败和最终通过日志分开保存。

---

## 重构前的核查记录

以下内容保留当时的路径与复现条件，已完成的改动以上文为准。

2026-12-25 · 现状核查已完成，改造建议为草案。适用 Pink/Cocos 工程 feat/20261223/mgq，基于 f09d52c 及当时的未提交和新增文件。未改动仓库、真实存档或资源，未重建游戏。依据 docs/architecture.md、docs/designs/production-asset-spec.md、tools/game-studios/pink-cocos.project.json 和实际代码。体积按 MiB 计。

### 结论与证据

核心执行与引擎分层清楚。仍需隔离兼容卡牌的视觉字段、原生资源注册和存档兼容判断。动态资源清单未完整覆盖启动链。不能据目录体积认定资源已淘汰。

1. **旧版外观影响存档**。用 tools/load-ts.cjs 的 createGameLoader 和内存存储生成经典章节 v1 的营地及出发后地图存档、四面骰章节 v5 的相同阶段存档。只把 assets/resources/data/cards.json 的 knife.color 从 #c29060 改为 #123456，再用独立加载器读取原档。经典两档均被 RunSaveCodec 判不兼容，四面骰两档均可读。仅留旧营地档并调用 FourSuitSaves.load 时，原配置能迁入 v5，换色后未迁入且迁移调用返回空警示，原存档未变。只调整 artKey 为 attack 的对照组均通过。原因见 assets/game/infrastructure/RunSaveCodec.ts 第 76–96、105–143 行，FourSuitSaves.ts 第 33–37 行。经典普通牌的规则比对仍含 color 和 art，实测变更的是 color。章节版本和存档格式版本需区分。
2. **启动资源漏检**。assets/game/presentation/GameDirector.ts 第 280–284 行在进入场景前等待多组资源。仅在测试进程里过滤 tools/check-assets.cjs 的 assets 文件枚举，同时隐藏文件和 .meta。隐藏 art/suit-paintings 下 9 张图、art/hand-dividers.png、art/battle-hud.png、art/shoulder 下的 hero、scouts、burrowers、watchers、champions、sovereigns 共 17 张 PNG，再加 art/onion-map/terrace-detail.effect 与 art/shoulder/surface-light.effect，仍然零失败。17 张图片合计约 54.29 MiB，图片加载出错会拒绝启动中的 Promise，两个特效有回退。当前文件均存在且在已有 Web 包内。该实验只验证清单覆盖，未模拟引擎启动。tests/shoulder-suit-art.test.cjs、battle-window.test.cjs 和 shoulder-layout.test.cjs 有独立覆盖。仅隐藏 fog-wisp.png 及 .meta 则检查报错，路径由 artwork.json 的 mapIcons.fogWisp 经 IllustrationCatalog.ts 的 MAP_ART 枚举。TerraceArt.ts 第 88 行仍重复写了路径。
3. **主场景静态依赖**。从 assets/TheEnd.scene 序列化根对象跟随 __id__ 及 __uuid__，按 .meta 主资源与子资源归属解析，递归检查 Scene、Prefab、Animation。共到达 53 个 Prefab。assets/resources/actors/ 中找到 17 个主场景可达的源文件，覆盖 sketch08、paperdoll08、native08、spine08。例为 BattleScreen.prefab 第 2691 行的 survivor-rig.json、MapScreen.prefab 到 PlayerActor.prefab 的多套绑定。CampSkillsScreen.prefab 第 15359 行引用 illustrations.plist。模拟隐藏前三个 08 子目录内的文件后，全项目审计有 256 条引用失败，含动画及评审场景。静态引用不代表当前玩法一定显示。该方法没有遍历所有材质、图集和骨骼的间接依赖，不能据此认定零静态引用的资源可删除。
4. **配置归属**。按 assets/game 下 TS 直接导入统计，core/content 的 22 份 JSON 中仅表现层导入的有 9 份，分别为 artwork、battle-breeze、battle-hud、camp-presentation、shoulder-composition、shoulder-lighting、sound、starting-relic-art、terrace。RuleText.ts 读取 motion.json 的 tooltipDelay 和 tooltipCount，GameText.ts 读取 texts.json，规则、应用和界面都有调用者。theme.json 既有静态导入也由 TheEnd.scene 第 2364 行绑定原生 JsonAsset。GameDirector.ts 第 245–264 行和 ContentRegistry.ts 第 56–74 行表明启动时读取 cards 和 enemies，四面骰沿用共享物资。四面骰原始表无颜色，但 SuitCards.ts 第 66、106–107 行生成颜色与备用图标，CardCatalog.ts 第 490 行计算标题色。CardPresentation.ts 中 23 个 new Color 有 21 个是无参构造，调用次数无法衡量写死的颜色数量。
5. **重复维护**。assets/game/presentation/cards/SuitArt.ts、tools/card-editor-server.cjs、tools/card-editor/four-suit.js 和 tools/author-suit-paintings.py 各自列出同一批九张画集。assets/game/presentation/actors/ShoulderComposition.ts 还维护 30 组敌人裁区。tools/check-architecture.cjs 允许全部 core/content JSON 并特判界面主题，未按用途隔离数据导入。

### 技术检查

- npm run check:architecture 检查 224 个 TS 文件，7 个顶层规则模块间直接导入为 0。唯一失败为 presentation/ui/EntrySelection.ts 第 20 行引入 DepartureFolio，后者第 9 行通过 import type 反向依赖。属于源码循环，反向边不会编译为运行时依赖。core 与 application 无 cc 引用。application/GameSession.ts 第 72 行在无种子时使用 Math.random。
- npm run check:assets 通过，857 份元数据、1639 个 UUID、122 份原生对象图、48 项动态图片检查。npm run check:content 连同 check:suits 通过。package.json 的 prebuild:web 执行这两类检查，不含完整测试。
- 定向 node --test 运行 tests 下 architecture、shoulder-suit-art、battle-window、shoulder-layout、terrace-map、value-text 六份 .test.cjs，36 项通过 35 项。唯一失败是同一源码循环。
- 16 时 28 分已有 build/web-desktop 目录共 220.70 MiB，assets/resources 子包约 140.33 MiB，四套 08 目录的路径均出现在子包 config.json。项目 assets 约 245.61 MiB，其中 assets/resources 和 assets/ashen-labyrinth 两者合计约 206.16 MiB。源目录体积、构建落盘和首次下载量是三个独立指标。

### 建议草案

先对颜色改动、旧档迁移建立回归用例，保证兼容已发布数据。复用游戏、工坊、烘焙与审计的图集清单，区分必需贴图和可降级特效。让 DepartureFolio 只依赖所需的界面字段。随后分批迁移纯表现配置，同步工坊、校验、文档与原生 UUID。瘦身前分别核查主场景、兼容模式、动态加载和评审资源的用途，解绑后重建测量。本文不确认任何素材淘汰或美术变更。
