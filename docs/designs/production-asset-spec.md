# The end 素材生产与原生接入规格

2026-12-23 · 现行制作与交付。画风和功能语义见[美术规范](art-bible.md)，验收与试配见[验收手册](art-validation.md)，旧版资源参数及导入记录见[历史技术附录](art-decision-log.md#assets-history)。所有路径以项目根目录为准，链接可直接查看对应的配置或实现。

## 资源目录与评审输出

- `assets/` 保存游戏实际使用的原生素材与导入配置，`art-source/` 保存正式素材生产源文件，`docs/` 保存设计文档、正式定标图和可复用的评审源代码。
- 临时出图、候选稿、对比图、截图、演示视频统一进入 `output/`。已有评审档案按原相对目录结构迁至 `output/designs/ui/`，其他旧评审媒体使用 `output/designs/` 或 `output/art-source/`。本地打开评审页前可运行 `node tools/stage-art-review.cjs`；既有 UI 评审脚本直接执行时会自动切换至该输出树。
- OpenViking 中已有评审资料的 URI 保留原地址。版本库只跟踪正式资料与源代码，需找回本地旧评审媒体时使用对应 OpenViking 档案。

## 修改前先定位来源

| 工作 | 改动入口 | 核对位置 |
| --- | --- | --- |
| 营地与入口 | [营地 Prefab](../../assets/prefabs/screens/GateCampScreen.prefab)、[日间](../../assets/ashen-labyrinth/interface/camp-arches-day.png)与[夜间](../../assets/ashen-labyrinth/interface/camp-arches-night.png)图 | [展示数据](../../assets/game/core/content/camp-presentation.json)记录默认光照、画幅安全区、物件和字标坐标。GateCampLayout 与 CampFraming 共同适配画幅，campLight=night 可核对夜景。窄窗仍用原方图与竖图 |
| 职业画册与出发准备 | [画册 Prefab](../../assets/prefabs/screens/CampClassScreen.prefab) 与 [入场弹层](../../assets/prefabs/ui/EntryTierPopup.prefab) | CampClassSelection 读取角色展示和规则数据。EntrySelection 复用原生按钮，四面骰场景使用 DepartureFolio，旧版入口仍单独显示。角色立绘或背景文件变更时使用 node tools/author-gate-camp.cjs camp camp-class 更新原生引用，常规构建不执行该工具 |
| 地表光照与白模 | [受光设置](../../assets/game/core/content/shoulder-lighting.json)、[场景材质](../../assets/resources/art/shoulder/surface-light.effect) | [ShoulderLighting](../../assets/game/presentation/actors/ShoulderLighting.ts) 给场景和白模分开传值。墙纹、雾和月光仅用于对应场景 |
| 站位与触点 | [站位数据](../../assets/game/core/content/shoulder-composition.json)、[窗口适配](../../assets/game/presentation/ui/BattleWindowLayout.ts) | [ShoulderComposition](../../assets/game/presentation/actors/ShoulderComposition.ts) 计算身体、意图、血条、目标框，[TideBattleLayout](../../assets/game/presentation/ui/TideBattleLayout.ts) 使用锚点。贴图缩小时独立核对选敌范围 |
| 战斗 UI | [04A 切片表](../../assets/game/core/content/battle-hud.json)、[图集](../../assets/resources/art/battle-hud.png) | [BattleHudArt](../../assets/game/presentation/ui/BattleHudArt.ts) 按密度切片，[UIProgress](../../assets/game/presentation/ui/UIProgress.ts) 处理动态填充。底板、血量与数字分离 |
| 物品、卡面和文字 | [主题](../../assets/ashen-labyrinth/interface/theme.json)、[卡牌 Prefab](../../assets/prefabs/cards/HandCard.prefab) | [CardPresentation](../../assets/game/presentation/cards/CardPresentation.ts)、[物资牌](../../assets/game/presentation/cards/SupplyCardFace.ts)、[卡牌组件记录](ui/card-component.md) |
| 牌内画与职业骰 | [基础牌内容](../../assets/game/core/content/four-suit-cards.json)、[全 76 张插画总表](card-illustration-plan.md)、[高清原画源](../../art-source/ashen-labyrinth/suit-paintings/)、[插画图集](../../assets/resources/art/suit-paintings/)、[分隔图集](../../assets/resources/art/hand-dividers.png) | [SuitArt](../../assets/game/presentation/cards/SuitArt.ts) 按基础编号取画，[离线烘焙脚本](../../tools/author-suit-paintings.py) 分离原画与运行时图集 |
| 手牌、遗物与声音 | [动作配置](../../assets/game/core/content/motion.json)、[投骰配置](../../assets/game/core/content/starting-relic-art.json)、[声音配置](../../assets/game/core/content/sound.json) | [HandPresentation](../../assets/game/presentation/cards/HandPresentation.ts)、[RelicDieRoll](../../assets/game/presentation/ui/RelicDieRoll.ts)、[DieRollAudio](../../assets/game/presentation/audio/DieRollAudio.ts) |

## 卡牌的分层交付

1. **模板**。以 [定稿手牌](ui/hand-template-final.png) 检查轮廓及信息分区。标准母版 224 × 340 设计单位，位置、大小与材质以主题的 `layout`、`curtains` 及原生绑定为准。牌名、费用、类型、正文、物资重量与提示保持可编辑，按高清文字方案检查小字号和缩放。
2. **帘布**。保留[稀有度图集](../../assets/ashen-labyrinth/interface/card-rarity.png)的透明边距和挂点，使用 [CurtainVisual](../../assets/game/presentation/cards/CurtainVisual.ts) 与现有主题配置校准。四种帘形各验三档品级。定稿后收短的比例已经体现在布局中，出图不再缩一次。
3. **职业分隔**。保留 R3、P5、03 深刻实心、无花色问号、独立的物资贯通线。四面骰走 `suitDivider`，区分无花色和无职业标记。触发光与铜面分开，受限时不能误报。检查普通、就绪、受限和减少动态状态。旧 M1 资料只供兼容追溯。
4. **插画**。按[制作表](card-illustration-plan.md)基础编号交付无框正方形 PNG。源文件在 `art-source/ashen-labyrinth/suit-paintings/<code>.png`，候选稿留在评审目录。插画内不烘焙费用、帘布、骰面与牌面文字。基础牌与升级、花色变体复用同一帧。核对战斗、奖励、背包与营火。详见[验收记录](art-validation.md#cards)。

## 地图与战斗背景

- [RouteMap](../../assets/game/presentation/map/RouteMap.ts) 分派地图。四面骰横屏探索与战斗中查看地图共用 M3 展示，旧版和竖屏保留原有画幅。ParchmentOnionMap 负责相机、动作与模式切换，ExtractionMapViewModel 提供位置与可用动作。
- [terrace.json](../../assets/game/core/content/terrace.json) 配置底图、图集索引、轨道、雾色与清晰度参数。TerraceLayout 按节点与同区路线计算影响范围。揭示状态控制雾层透明度，区域价值仅影响蓝灰到淡红的过渡。TerraceBoard 按揭示状态更新雾贴图，再绘制连线和标志，TerraceControls 与 ExpeditionBar 绘制导航。原图 [M3](../../assets/resources/art/onion-map/terrace-m3.jpg) 无实体路线，底图和交互跟随同一相机。修改图标源后单独运行 `node tools/author-terrace-icons.cjs`，普通构建不执行。
- [M3 无损母图](../../art-source/ashen-labyrinth/route-map/terrace-m3-4k.png)由九幅重叠区域补画后拼合，以原图校准整体明暗和色调。[默认资源](../../assets/resources/art/onion-map/terrace-m3-4k.jpg)为 3840 × 2160、JPEG 质量 94、4:4:4，关闭裁切和合图，启用线性多级纹理过滤。[TerraceArt](../../assets/game/presentation/map/TerraceArt.ts)按设备纹理上限选择资源，尺寸不足或加载失败时用原版 1344 × 756。替换时同步维护配置中的底图宽度和导入尺寸。
- [地形材质](../../assets/resources/art/onion-map/terrace-detail.effect)按实际像素放大比调节 Catmull-Rom 插值与受限的亮度细节增强，仅作用于地图底图。构图、坐标、最大倍率不随源图分辨率变化。见[同位置实机对照](ui/terrace-4k/index.html)。
- [ShoulderBattle](../../assets/game/presentation/actors/ShoulderBattle.ts) 控制战斗背景，地表底图也被 [RewardScreenPresenter](../../assets/game/presentation/cards/RewardScreenPresenter.ts) 使用。替换前检查两处。M3 目前通过[隔离试配脚本](ui/battle-star-terrace/capture.cjs)加载四张独立无 UI 底图，使用真实白模和 HUD，禁用 EF3 墙面与火盆专用材质。试配不会选择正式关卡或覆盖运行资源。

## 原生导入与交付

- 沿用 [Pink/Cocos 项目配置](../../tools/game-studios/pink-cocos.project.json)、Scene、Prefab、Animation 和原生导入。视觉数值由表现配置管理。玩法表不保存颜色、字号、SpriteFrame 或动画对象。
- 读取当前 `.pink/settings.json`，使用 `tools/pink.cjs` 选择已安装 SDK。新图集由 Pink 导入分配 UUID 后再编写动画/Prefab；已有 `.meta` 和 fileId 原位保留。普通 `npm run build:web` 不调用素材或布局生成工具。
- 只有改动矢量稿或单张高清牌画时，才显式运行 [04A 离线制图](../../tools/author-battle-hud.cjs) 或 [卡内插画离线烘焙](../../tools/author-suit-paintings.py)。运行时只加载烘焙好的图集和切片表。检查透明像素、裁切、边距防串色与 Mipmap 层数。禁用、焦点、悬停、按下与点击范围仍由原生控件管理。
- 交付记录注明对象、状态、日期、源文件、导出物、绑定、适配尺寸、证据、风险与复核人。调参看上表所指文件，版本变化写入[历史记录](art-decision-log.md)，验收结果写入[验收手册](art-validation.md)。

## 卡内画发布检查 · 2026-12-22

- [正式原画清单](../../art-source/ashen-labyrinth/suit-paintings/approved.json)以卡牌稳定编号关联正式卡牌名 PNG 文件和 SHA-256，例如「打击.png」。使用 `Get-FileHash` 读取并转为小写。核对编号与原画后，将登记项和文件同批交付。试绘、已选、已接入、实机终审各有独立记录。禁止自动把目录里的图片全部登记。
- `node tools/check-card-illustrations.cjs` 核对制作表。运行 `python tools/author-suit-paintings.py` 前需要 Pillow。烘焙脚本先检查整个正式目录。登记文件缺失、内容不符、编号未知、图片无法解码、非正方形或混入未登记 PNG 时停止，不改图集。指定图集没有任何已批准原画时也停止。通过预检后，未登记格位沿用首次烘焙时的 `_legacy-sheets` 快照，保留快照与原图集 UUID。脚本只在显式调用时运行。
- 目标规格为 foundation 2 × 2，边长 2048，每格 1024，有效边长 1014。其余图集 3 × 3，边长 2046，每格 682，有效边长 672。每侧延展 5 像素，采用线性 Mipmap。截至 2026-12-23，foundation、edge、reckoning、bastion、oath、clockwork、alchemy 已按目标规格烘焙。movement、fortune 仍为 1254 × 1254。逐张以实际图宽切片。
- 检查 `python tests/test_suit_paintings.py` 和 `node --test tests/shoulder-suit-art.test.cjs`。前者在独立副本验证缺失、误放、篡改和重复烘焙，后者检查切片覆盖、复用和加载失败重试。画面观察另记在验收手册。
