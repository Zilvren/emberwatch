# The end 内容工坊设计与接入

## 卡牌悬停说明 · 2026-12-30

用户已选 A，游戏与工坊已接入。「动效与交互 → 手牌与悬停 → 悬停说明」可调标题、正文、状态与分类字号、正文行距、内边距、框宽、间隔、数量和停留时间。「界面主题 → 组件色板 → 悬停说明」调整文字、底色、细边和阴影。魔术师演示当令和重复生效，战士演示武器及其衍生牌。按当前草稿取卡和文案，调参时保留说明预览。

两页共用 `assets/game/presentation/cards/CardTooltipLayout.ts`，取值来自 `motion.cards` 与 `theme.layers.CardHoverTooltip`。旧草稿由 `tools/card-editor/auto-links.mjs` 补齐新字段并迁移旧色值，保留自定义字号、宽度与间隔。预览代码见 `tools/card-editor/visuals.js`。保存回读与两职业差异由 `tools/qa/workshop-world.cjs` 验证。

## 筹码逐枚直落 · 2026-12-30

已接入「动效与交互 → 状态变化」。预览单枚、双枚、八枚和慢放，使用原生图集和 `StatusMotion.ts` 的轨迹与数字曲线。`assets/config/presentation/motion.json` 的 `status` 组提供落差、时长、间隔、倾角、落稳时长、按压距离、数字回弹和数字减速八个参数。`chipCountEase` 只影响数字，筹码间隔由 `chipGap` 独立控制，必须短于单枚下落时长。旧草稿只补缺项。`tools/qa/workshop-world.cjs` 检查实际预览和参数保存回读。

2026-12-26 · 用户已确认游戏和工坊的范围。本地 Pink/Cocos 工程已接入，具体界面交互和数值需要使用反馈。归档于 `viking://~/resources/projects/the-end/designs/card-editor.md`。

## 魔术师选人图 · 2026-12-30

**已接入，造型待审。** 「角色与探索 → 魔术师」和「资源 → 营地」通过 `tools/card-editor/faces.js` 的 `magicianPortrait` 读取同一份 `camp-presentation.magician.figure` 和 `background`。从「选人图片」进入配置，背景可留空。战士继续使用自己的 `actorId`。工坊缩略图便于核对素材搭配，画幅裁切和脚下阴影以 [Cocos 实机](designs/art-validation.md#magician-b25-live)为准。更换原生引用后执行 `node tools/author-gate-camp.cjs camp-class`，同路径替换且保留原有 .meta 时直接重新导出。回归入口为 `tools/qa/workshop-world.cjs` 和 `tools/qa/professions-web.cjs`。

## 魔术师牌面与机制说明 · 2026-12-29

**用户确认，已接入。** 74 种专属牌与两种共用战斗牌均由 `assets/config/gameplay/four-suit-cards.json` 的 `text` 和 `upText` 驱动。数值引用通过 `SuitCards.ts` 解析，战斗手牌显示实际预览。原生端和工坊共用 `SuitFace.ts` 的断行、居中、字号和词条逻辑。末行金色「消耗」跟随 `exhaust`，与正文一起居中。悬停只解释机制，无词条时不弹窗。战士的模板独立。

「文案 → 魔术师卡牌机制」可修改当令、易伤、骰子前进、筹码、押注和弹窗提示。选花色弹窗与牌面共用前进说明，四种花色已亮时提示满轮和新一轮选色。01、59 的 `chips` 只决定获得数量。普通押注移到血条下的筹码图标，53 和 60 改为强化下一次开奖。11 的兑现参数和 54 的额外抽牌参数也已移除。旧工坊草稿的失效参数及对应说明由 `tools/card-editor/auto-links.mjs` 处理，保留作者编辑过的费用、名称及仍生效的数值。

**2026-12-29 · 主动押注，已确认并接入。** 「角色与探索 → 魔术师 → 主动押注」分别编辑单色和双色倍率。普通押注由 `assets/config/gameplay/suit-expedition.json` 的 `wagerSingleOdds` 和 `wagerDualOdds` 驱动，默认 4 倍和 2 倍。01「小注突袭」和 59「下注」只编辑伤害或格挡及获得筹码。01 不再有押中抽牌。53、60 的「返还加成（%）」读取 `returnBonusPercent`，普通和升级版可分别编辑。加成对单押、双押和跟押后的整单生效。旧草稿导入后去掉原来的 `odds` 及入局、改押和手动补掷提示。10、39 可先打后押。39 抽牌并立即给格挡，下一次开奖未中就自动补掷。67 和 69 打出后直接生效。实战选择、取消和跟押见 `SuitConsole.ts`、`BattleVitals.ts`、`SuitWagers.ts`。

**2026-12-29 · 押注与前进选牌。** 「美术资源 → 战斗界面」用普通手牌模板展示 B「翻卷纸片」，隐藏能量与帘布，黑桃演示选中效果。原手牌收拢比例、叠放间距、收拢时间、扇开时间、间隔、恢复时间、悬停与选中抬起均使用 `battle-hud.magician` 中的 picker 参数。花色牌和普通手牌共用扇形配置。切片只读，旧草稿补齐默认参数。点一张或两张后按「押注」提交，前进只点一张。文案在「魔术师卡牌机制」中维护。

**手牌染色与目标选择 · 2026-12-30。** 已接入。战斗界面通过 `battle-hud.magician.choiceMuted` 和 `choiceGap` 编辑不可选手牌的不透明度与提示间距。「动效 → 手牌染色」读写 `motion.dye` 的八个参数，预览四种墨色及红桃慢放。「主题 → 组件色板 → 手牌染色」读写 `theme.layers.CardDye`。方片已选 B 暖橙，红桃沿用绯红。前进与染色共用 `texts.groups.SuitCombat.cancelCardPlay`，存档中的临时出牌记录由引擎维护。工坊与游戏共用 `CardDyeMotion.ts` 和 `DyePaper.ts`，旧草稿保留已调的色值和时序，新组从当前项目补全。详见[染色反馈及复核](designs/ui/dye-effects/README.md)。

**2026-12-29 · 逐牌描述字号，已接入。** 卡牌库的编号牌在「数值」和「规则说明」均可选普通版与升级版字号。普通版的「自动」使用现有模板，升级版默认跟随普通版，也可另选。编号牌的 `ruleFontSize`、`upRuleFontSize` 是可选外观字段，不计入牌效参数和存档指纹。普通卡和物资卡在「基本属性」里选「描述字号」，保存时由 `appearance.cjs` 分离到 `classic-card-art.json`。还原自动会移除对应覆盖，未改动的牌沿用原值。

魔术师卡牌库主预览与实战手牌共用 `SuitFace.ts` 的 174 × 258 排版，卡面下显示实际采用的字号。首行、后文和金色「消耗」使用同一字号。选择范围为 8 到 15.5 号，间隔半号。放不下时优先使用空行断句，再将整段等比收小。未单独设置时，`theme.card.suitHandSize` 与 `suitHandStep` 保持之前的默认行为。放大、选中、实战数值和窗口比例会改变最终屏幕显示。编辑入口见 `tools/card-editor/four-suit.js`、`cards.js`、`forms.js`、`faces.js` 和 `inspector.js`。

编辑和检查入口为 `tools/card-editor/four-suit.js`、`faces.js`、`cards.js`、`wording.js` 和 `tests/suit-card-drafts.test.cjs`。可在[卡面对照页](../output/playwright/magician-card-copy-20261229/cards/index.html)查阅普通及升级效果。

## 赌单撕开 · 2026-12-29

**The end · 03 已接入。** 在「动效与交互 → 状态变化 → 赌单撕开」预览象牙牌沿斜口撕开。时长、单侧分离距离与下落距离来自 `assets/config/presentation/motion.json` 的 `status.tearDuration`、`status.tearDrift`、`status.tearDrop`。工坊及原生端共用 `assets/game/presentation/effects/StatusMotion.ts` 和魔术师图集。编辑校验及旧稿兼容见 `tools/card-editor/authoring.cjs`、`review.js`，预览和回读检查见 `status-preview.js`、`tools/qa/workshop-world.cjs`。

## 魔术师战斗骰 · 2026-12-29

**The end · 浅金战斗骰已接入。** 资源 → 战斗界面使用实际图集。可调整与结束回合间距、骰体尺寸、横向展开尺寸、拖动与归位、折叠时长、原地抛起高度和时长、四花首次渐亮与呼吸节奏。数据见 `assets/config/presentation/battle-hud.json`。图集规格和状态顺序只读，编辑和校验共用 `tools/card-editor/vitals-fields.mjs`，旧稿兼容见 `tools/card-editor/review.js`，保存回读见 `tools/qa/workshop-world.cjs`。2026-12-29 加入展开补光档位，0 原色、1 微亮、2 中亮。旧草稿保留原有可调参数，并迁移只读图集列数。卡牌预览和新建选花使用与起始遗物相同的图块，分隔细线和前置刻印独立叠加。

**2026-12-29 · 四花齐亮 01 柔亮。** 战斗界面预览增加整骰发光图集，四花齐亮时显示合拢和当前补光档位的四面帧。`fullGlowResource` 与 `fullGlowCell` 是只读导入规格。渐亮时长、呼吸和峰值沿用现有参数。卡牌库《封盘》及其升级版沿用 36 号记录，由同一 `four-suit-cards.json` 条目生成。

## 搜刮战斗牌概率 · 2026-12-29

**用户确认，已接入。** 正式地图的古石匣和未知地点共用 `assets/config/gameplay/rewards.json` 的 `fieldBattlePercent`，初始值为 0。工坊「牌组与奖励 → 掉落规则 → 搜刮物资点与战斗卡」可设 0 到 100 的整数百分比。`assets/game/core/systems/ExplorationRules.ts` 按节点判定一次，命中后才生成该地点配置的战斗牌候选。未知地点保留 3 张候选，古石匣沿用 0 张。若要开启古石匣的战斗牌，也需调高该地点的候选张数。概率为 0 或 100，或者候选数量为 0 时，不额外抽取概率随机数。

两职业、各风险区使用同一规则。保留物资点和物资卡、已生成的奖励、遗物宝箱、战斗胜利选牌及战后保底。字段与编辑入口见 `tools/card-editor/authoring.cjs`、`rewards.js`、`review.js`。校验与回归见 `tools/check-content.cjs`、`tests/four-suit-relic-chest.test.cjs`、`tests/workshop.test.cjs` 和 `tools/qa/workshop-world.cjs`。

## 全部怪物与双怪结算 · 2026-12-28

**用户确认，已接入。** 游戏与工坊共用新版怪物行动、遭遇编组和数值。正式 Web Desktop 运行用项目当前配置，工坊试玩加载当次草稿。旧战斗机制由只读的 `previous-encounters.json` 保留。

- 「怪物 → 基础招式」编辑基础招式名称、每段伤害、段数，「机制参数」编辑护甲、自损、成长及条件攻击数值。当前行动组和分支见「行动试算」。可选减伤招式保持单段，减伤值 0–2，选择 0 关闭。白卒间隔为 3 的倍数，首领阶段长度在「遭遇」设置。
- 「行动试算」与游戏共享行动顺序、出招分支、意图文字及分段伤害。可指定起始轮、假设已损血、破甲和层级。随机怪可输入出招种子，缺齿兽可预览磨牙受伤后的补咬。双怪并排显示两只的出招、分段和合计，指定一侧退场可看到另一只接下来的行动。所有试算参数只作用于预览。
- 长廊狱主的「落闸剩余甲」只影响试算。留空使用满甲，数值限制在 0 至本次升闸时获得的护甲之间。试算和游戏意图都显示本次余甲、满甲及基础碎石伤害。落闸的主击和碎石分段结算，破甲后只保留主击。「碎石伤害上限」沿用 `suit-traits.traits.b01.rock`。导入时 `auto-links.mjs` 只替换旧版默认落闸描述，保留自定义描述。
- 「遭遇 → 双怪组合」按有序成员编号查询 `suit-enemies.formations`。每组独立持有两份生命和攻击顺序，一份整场物资及奖励候选数。加权重复行共用一份数据，重排不改变成员数值。新增编组以单怪生命、循环、合计物资和较大的候选数初始化，可继续编辑。删除最后一个同名组合时收起相应设置。第二层起的生命加成为固定一次，成员分别取整。
- 相关代码为 `tools/card-editor/current-world.js`、`monster-patterns.js`、`encounter-data.mjs`、`inspector.js`、`project-validation.cjs`、`shared.cjs`、`registry.cjs` 和 `tools/card-editor-server.cjs`。旧版导入只合入能匹配的通用字段和行动修改，原有封格、加费和手牌限制参数不套用到新能力。恢复旧会话会另存旧内容，再按新版数据迁移。
- 文案页共用 `texts.groups.EnemyIntent` 下的出招、条件和伤害段说明。旧导出导入时补齐缺少的意图字段，并更新可识别的旧默认怪物说明，自定义描述继续使用。现行出招见 [怪物出招与意图](designs/monster-action-patterns.md)。

## 营火文案与旧草稿 · 2026-12-27

**已接入。** 「地图」与游戏共用 `ExtractionMap.ts` 的支路营火选址。预览按改动后的道路和宝箱投放检查支路，`extraction.config.campfireBudget` 仍决定营火预算。营火不提供撤离或移除卡牌。按钮使用 `texts.labels.rest`，休整条件和升级对比提示使用 `texts.groups.CampfireMenu`。恢复量由 `GameRenderer.ts` 按当前生命和遗物加成填写。旧版默认文案由 `tools/card-editor/auto-links.mjs` 迁移，补全新字段，清理废弃提示，保留自定义文字。回归见 `tests/value-text.test.cjs`、`tools/qa/workshop-world.cjs` 和 `tools/qa/campfire-route.cjs`。

## 高原地图与遗物 · 2026-12-27

**四个遗物宝箱换位 · 已接入。** 地图预览和游戏共用 `assets/game/core/content/ExtractionMap.ts` 与 `RelicChestPlacement.ts`。起始分支内圈优先放一箱，其余按实际通路和最少战斗场次分散投放，优先为高危外圈留一箱。修改节点总数、宝箱比例、种子或楼层后，预览用同一生成器重新选点。未新增表、存档字段或固定坐标。回归见 `tools/qa/workshop-world.cjs`。

「地图 → 生成参数」中的古石匣占比和遗物宝箱占比分别绑定 `extraction.config.chestPercent` 与 `extraction.config.relicChestPercent`。当前古石匣（普通搜刮）默认 10%，遗物宝箱默认 5%。按整层节点数分别四舍五入。70 格投放 7 个古石匣、4 个遗物宝箱，60 格投放 6 个古石匣、3 个遗物宝箱。调高古石匣占比时从普通战斗调配，保留未知事件。地图预览按当前种子显示战斗总数，底部分类计数包含起点。第 2、3 版工坊草稿沿用项目里的新占比。地图生成版本和存档格式由引擎维护。

**The end · 已接入。** 「地图」按当前种子显示内圈新增通路数和遗物宝箱数。切到「全部节点」点宝箱即可打开「遗物宝箱」。该页修改宝箱名称、遗物池及六件探索遗物的名称、单件数值和效果说明。说明中的 `{amount}` 取自同一记录。三件随行遗物引用「营地 → 遗物商店」，可从宝箱编辑器跳转。停用的效果不参与抽取。至少保留三件可叠加的探索遗物，以便后期仍能给出三个不同候选。

「资源 → 遗物」读取原生图集的九个裁区并编辑插画绑定。「资源 → 星辉高台」可查看和调整开箱、关箱的切片及地图尺寸。原有 24 格地图图集的顺序独立保留。字段可在「全部配置」按 `extraction.relicChest`、`artwork.relicFrames`、`terrace.relicSheet` 和 `terrace.landmarks.size.relicChest` 检索。旧版草稿缺少新增字段时保留当前绑定。生成版本号、存档字段、遗物效果编号及通路判定由引擎维护。

规则与作用域见[探索地图](designs/extraction-onion-map.md)。对应 `tools/card-editor/world.js`、`terrace.js`、`resources.js`、`visuals.js`、`authoring.cjs`、`project-validation.cjs` 和 `tools/qa/workshop-world.cjs`。

## 交付约定

项目只有当前这一款游戏。工坊首页、卡面、配置校验和「运行游戏」以同一组原生数据为准。魔术师和战士共享一份营地进度、同一张地图和同一组怪物。旧卡默认用于战士，旧章节入口保持撤下。新增和修改游戏内容时同步更新工坊。详见[职业系统](professions.md)。

普通游戏由 `GameDirector.ts`、`GameSession.ts` 和 `SurvivalGame.ts` 启动 `FOUR_SUIT_SCENARIO`。旧书签的 `campaign=classic` 或 `cards=live` 不再选择旧玩法。正式存档交给 `FourSuitSaves.ts`。历史营地数据通过 `RunSaveCodec.ts` 验证后转换，进行中的退役旅程不在当前游戏中续玩。源槽保留。历史章节、存档和重播的回归样例位于 `tests/fixtures/`，不打入游戏。

## 数据和控件

`tools/card-editor/registry.cjs` 盘点 `assets/config/**` 与 `assets/resources/data/**`。每个登记项给出显示名、分组、专用编辑页、物理来源、说明和只读属性。`tools/config-paths.cjs` 提供共用路径。`appearance.cjs` 通过稳定 ID 将卡牌和备用物资各自的外观与规则配对，写回时重新拆分。当前共 33 个源文件、31 张逻辑表，26 张可编辑。历史怪物、历史编组、旧档外观快照、旧战斗兼容记录、原生加载契约只读。历史校验表不作为玩法页面展示。

| 领域 | 正式来源与受控入口 |
| --- | --- |
| 卡库 | `four-suit-cards.json` 维护编号牌和升级，`cards.json` 维护旧卡、新建牌和物资。两张表均以 `profession` 指定魔术师、战士或全职业共用。`card-ownership.js` 统一选择器、筛选、张数和可用奖励。`four-suit.js` 与 `cards.js` 保留各自的牌效编辑器，引用同一归属规则 |
| 新建花色 | `tools/card-editor/card-ownership.js` 用正式分隔纹图集生成五个单选项，默认问号骰。`cards.js` 在新建时保存花色，`four-suit.js` 和 `inspector.js` 分别负责卡库筛选与字段编辑。普通魔术师战斗牌的 `suit` 由 `CardCatalog.ts` 校验，编号牌继续使用原印刷规则 |
| 牌面 | 原生和工坊共用 `Professions.ts`、`SuitCards.ts`、`SuitFace.ts` 与 `CardViewModel.ts`。共用牌根据查看职业选择模板。`theme.layout` 供魔术师与物资使用，`theme.warriorLayout` 独立保存战士排版。比较、预览、拖动和还原操作使用该职业对应的字段 |
| 角色 | `suit-expedition.json`、`starting-relics.json`、`camp-presentation.json`、`starting-relic-art.json` 共同提供职业与出发信息。`CampClassSelection.ts` 在运行时读取资料文字。战士临时形象来自已有角色图集。魔术师立绘与背景为原生资源引用，换图还须同步原生预制体 |
| 战斗 | `suit-enemies.json` 管理名称、行动、奖励、物资、场数、单独出场与编组。`suit-traits.json` 管理能力名称、描述、参数和首领阶段轮数。`SuitEnemies.ts` 校验字段与编组，双怪顺序决定出手顺序 |
| 世界 | `camp.json`、`chapter.json`、`extraction.json`、`rewards.json`、`limits.json` 提供共用地形、营地、奖励及上限。初始生命、初始物资、紧急档体力、营火治疗和罕见牌概率直接编辑职业实际来源 |
| 场景与资源 | `terrace.json`、`battle-breeze.json`、`battle-hud.json`、`shoulder-composition.json`、`shoulder-lighting.json`、`actor-atlases.json` 和 `media-directories.json` 由全部配置页按路径组织。`texts.json`、`motion.json`、`theme.json`、`artwork.json` 与 `sound.json` 另有专用页面 |
| 高台底画动效 · 2027-01-01 已接入 | 「资源 → 星辉高台」和「全部配置」使用 `terrace.forest` 的林木图集及远景、中景、近景树林开关。地图、战场分区和资源预览共用 `TerraceCanopy.ts` 的静态组合。`terrace.ambience` 的速度为 0–2 倍，草甸风痕、树冠摇曳、湖面波光、湖岸薄雾和草间流萤为 0–1。树冠摇曳为零保留静态树林，关闭林带后才能看到下面的地形。横屏试放读取未保存草稿，不写玩家存档。旧草稿缺少树林、动效或树冠摆幅时沿用当前对应值。 |
| 魔术师受光 · 2026-12-31 已接入 | 「资源 → 战场」选择地表场景与魔术师，可编辑 `shoulder-lighting.magician.scenes` 对应场景的 16 个值。天光、反光、主光和轮廓光各四项，负光向从左照入，地面反光允许负色值。专用控件和「全部配置」共用 `portrait-light-fields.mjs` 的名称和范围，材质路径只读。构图预览保留原色，运行游戏读取当前草稿。战士与地下隐藏控件。旧草稿缺失受光组时沿用当前项目的整组值 |

`inspector.js` 遍历可见表的原始字段，按布尔、文字、数字、颜色、已知枚举等生成控件。分组和分页避免一次渲染整套风动与图集数据。新增字段自动进入路径检索。卡牌机制、怪物行为、稳定标识、图集生产及原生节点仍由对应代码与原生资源保证，修改说明不会产生新机制。

## 页面与实际数据的对应关系

**血条受击 · 2026-12-27 · 已接入**。在「动效与交互 → 血条受击」可按两次命中或连续攻击查看节奏。参数取自 `motion.vitals`，位移与时间边界由 `tools/card-editor/authoring.cjs` 校验。工坊示意按比例演示时序，复用 `VitalTimeline.ts` 与战斗图集。实际伤害由游戏结算。残影和伤害字色在「主题」中管理，全部配置可检索。

**生命条与状态 · 2026-12-27 · 已接入**。在「资源 → 战斗界面」查看原生图集切片，编辑血条宽度、护盾水平偏移、状态图标间距、状态行下移、小屏放大起始高度和最大倍率。在「全部配置」中检索 `battle-hud.vitals`。两处共用 `assets/config/presentation/battle-hud.json`。显示范围由 `tools/card-editor/vitals-fields.mjs` 定义，保存时校验护盾和生命条的距离。名称和解释在「文字 → 生命、护盾与状态」编辑，颜色在主题的战斗控件组编辑。

**怪物能力与编组 · 2026-12-27 · 已接入**。普通怪物的「仅单独出现」写入 `suit-enemies.enemies.<id>.soloOnly`。探路犬默认开启。单怪池仍可选，双怪的两个位置都不可选。已编组的怪物需要先从双怪组合移出。同一行不可选择两只相同怪物，也不可选仅单独出现的怪物。允许重复行增加权重。

怪物页的「能力名称」和「能力描述」分别编辑 `suit-traits.traits.<id>.ability` 与 `rule`。名称单独显示，描述用同一条记录里的数值占位符。怪物搜索可查能力名，全部配置可检索这三个字段。工坊预览与游戏的悬停说明共用数据。相关入口为 `tools/card-editor/current-world.js`、`inspector.js`、`assets/game/core/content/SuitEnemies.ts` 和 `assets/game/presentation/ui/EnemyIntent.ts`。

- `terrace.js` 复用 `ExtractionMap.ts` 的种子与地形生成，调用 `createExtractionProgress`、`buildParchmentMapView` 和 `mistPixels`。横屏及窄窗共用 `terrace.json` 的 24 格图集和附加操作栏裁区。开局迷雾与全部揭示使用不同的进度副本。分区叠层仅供编辑定位。2027-01-01 起，「资源 → 星辉高台 → 地图界面」可调 A 版青石横栏透明度、探索雾层及未揭示节点的不透明度、可前往图标倍率和小屏地标倍率。`terrace.interface` 与「全部配置」共用字段定义、校验、草稿和保存回读。改动不改变战斗顶栏。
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
