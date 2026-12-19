# The end 素材生产与原生接入规格

**2026-12-20 · 四面骰资源更新。** 营地改用 `assets/ashen-labyrinth/interface/starlit-*.png`、`keeper-stars.png` 与 `skill-slate*.png`。旧火光材质、拼接扩边和旧图已从新分支撤下。战场原画及白模在 `assets/resources/art/shoulder/`，卡内画在 `assets/resources/art/suit-paintings/`。使用 Pink 原生 `.meta`、预加载和分帧。见[本版规格](four-suit-rebuild.md)。

## 2026-12-17 · 手牌模板与窗帘交付

适用项目为 The end，现行模板参数取自原生实现，用户确认[手牌模板定稿](ui/hand-template-final.png)。武器 05 B、物资 02 B，暗灰布面与 02 缝边。成品纹理待制作。首要原则见[美术规范](art-bible.md)。插画内容待重做，模板与插画应可独立替换。

| 对象 | 已有规格和约束 |
| --- | --- |
| 整牌与阅读区 | 基准 224 × 340 设计单位。细古铜双边、角部内弧、风化暗石板。保留 M1 双弦微菱拱这一道分界。标准战斗牌上部插画节点 218 × 230，遮住插画仍能读牌 |
| 代价与类型 | 牌心为原点，正 Y 向上。费用火焰中心 (−79, 136)，宽 82。物资用 66 × 66 重量铜环。帘布节点中心 (−79, 58)，大小 68 × 126。上端压在徽章后方，不挂字、不增设第二枚徽章 |
| 原生图集 | `assets/ashen-labyrinth/interface/card-rarity.png` 为 2048 × 1600。帘布单格 160 × 256，左上为原点。列起点 X 为 1024 / 1184 / 1344，行起点 Y 为 0 / 256 / 512 / 768。列对应普通、稀有、罕见，行对应攻击、技能、武器或能力、物资。首两行不改 |
| 字阶与颜色 | 常规战斗牌卡名、类型、效果为 20.5 / 11.4 / 14.5，紧凑为 17.5 / 9.8 / 13.4。宋体优先，徽章单独使用粗数字。标题 `#F4EBD9`，效果 `#E4DCD0`，正文底色参数 `#252328`。类型字三档 `#BCB4AB`、`#96B8CE`、`#D6BA78`，不是帘布纯色填充 |
| 触发状态 | 当前条件满足且可用时，菱形与外框同频呼吸一个周期 1.7 秒。由未满足转入就绪时点亮约 0.28 秒。受限时停止呼吸并降低亮度。减少动态效果时保持静态提示 |

**选型记录**。`docs/designs/ui/hand-curtain-options.png` 为 1254 × 1254 的透明评审样稿，使用项目原版攻击和防御帘布作图像生成参照，2026-12-17。八款以相同上沿和布质探索不同收帘方式。只用于[对照页](ui/hand-template.html)，不能直接覆盖原生图集。武器 05 取样稿第二排第一幅，中央提起、布边连续，对应图集 Y=512。物资 02 取第一排第二幅，左高右低，对应 Y=768。两类后续各绘三档，共用画布与挂点，保留透明边距、切片位置、`.meta` UUID 与 Prefab 绑定。首稿的褶皱过多，亮部偏强，后续以这两幅原图为基准减褶。

**2026-12-17 布面定稿 · 05 B 与 02 B**。在[原稿与三档减褶](ui/hand-template.html#folds)中，左列取第一张八款样稿的 05 与 02，始终展示原样。`docs/designs/ui/curtain-reduction.png` 是使用原来两幅帘形和用户手牌截图制作的 ImageGen 试稿，2172 × 724。页面用原稿透明轮廓和下摆限定新布面范围。A、B 逐步提高中间组新布面的占比，C 取最后一组。定稿预览的布面亮度为原亮度的 85.5%。成品以定稿视觉效果为准。核对左上数字是否先被看清、中央提起和左侧提起是否仍能区分、卷边是否可读。武器及能力使用 05 B，物资使用 02 B。两者都收浅副褶，评审页将中间组对应布面以 78% 不透明度分别叠回 05 和 02 原稿。三档品级均沿用所选褶皱。

**画风边界**。角色和旧插画仅保留工程记录。主角与卡内插画待重设。整体画风待选，评审使用空白手牌模板、无人环境和物件，参见[美术规范](art-bible.md)。

**2026-12-17 · 缝边定稿 · 02**。在[评审页](ui/hand-template.html#hems)中，缝边为布面上方、徽章下方的独立预览层。按 68 × 126 的帘布坐标分别沿 05 的拱口、02 的斜边和两侧走线。对照列保留原稿，01、02、03 仅改变浅色缝边层的不透明度，分别为 13%、24.5%、41%。它们是评审页的模拟参数。02 对应用户确认定稿前最后展示的整牌效果，成品以该效果为准。原生图集和绑定保持现状。

**实现入口**。`assets/game/presentation/cards/CardPresentation.ts`、`CardViewModel.ts`、`SupplyCardFace.ts`，`assets/prefabs/cards/HandCard.prefab` 与 `assets/ashen-labyrinth/interface/theme.json`。标准卡与紧凑卡分别按真实尺寸验收，物资牌另核重量铜环和正文。没有批准改动运行资源。

## 2026-11-30 · 休息石龛与合成工作台

《The end》已在 Pink/Cocos 主场景实装，最终美术认可待玩家试玩。四张 ImageGen 源稿保存在 `art-source/ashen-labyrinth/interface/`。石龛参照本作门前营地；装备、铺盖与锤砧参照本作背包的灰紫暗部、旧金属与皮革笔触。

| 用途 | 源稿与游戏资源 | 原生接入与验收 |
| --- | --- | --- |
| 休息点背景 | `rest-alcove.png` 1586×992，游戏用 `rest-alcove.jpg` 1440×900，中央火光和地面留作视觉中心 | `RestScreen.prefab` 全屏裁切，横竖屏都保留火堆 |
| 休息选项 | `rest-bedroll.png` 1254×1254 透明源稿，导出贴图 256×164 | 中央锚点，画面尺寸 130×83，整个选项接收点击 |
| 工作台卡图 | `craft-items.png` 1263×1245 透明源稿，按物件裁切后输出 1024×1024 图集 | `craft-items.plist` 的 16 个帧名对应卡牌 ID。每格 256×256，内图最多 244×244，四边各留至少 6 像素。中心锚点，等比装入对应卡面 |
| 制作锤砧 | `craft-anvil.png` 1254×1254 透明源稿，游戏用 224×224 PNG | 桌面绘制为 97×97，整个 136×112 的锤砧按钮接收点击。材料足够时外边亮起 |

运行资源目录为 `assets/ashen-labyrinth/interface/`。Pink 先导入位图与图集，保留同名 `.meta`；合成图集 UUID 为 `5d16e616-8668-4566-912d-6af7470b288b`。用 `node tools/author-rest-site.cjs` 和 `node tools/build-recipe-ui.cjs --popup-only` 单独装配预制体。工作台同时使用原有 `skill-workbench.jpg`、`journal-leaf.png`、`card-rarity.plist`、`control-icons.plist`。桌面、窄屏、多产物及缺件状态已用主场景实际输入核对，截图见 `output/playwright/rest-site/`。

## 2026-11-29 · 执灯人格挡反馈

《The end》已实装。焦土迷宫里，执灯人通过收掌出牌触发格挡牌效，血条旁的盾形计数显示当前格挡。完全抵消敌方伤害时显示「完全格挡」浮字。旧盾形预制体 `BlockBurst`、主场景引用和获得格挡时的数值浮字已移除，露出角色动作和碎牌。原先共用盾形特效的抽牌、装备与敌方蓄势提示直接显示浮字。实现在 `assets/TheEnd.scene` 和 `assets/game/presentation/GameDirector.ts`。

## 2026-11-30 · 折光石廊地图与四类节点（已接入）

《The end》的纵向石廊原画为 1024×1536，放大镜与营地火盆排在一张 1774×887 的透明原画上。两张都用 ImageGen 参照项目原画重绘，源稿分别为 `art-source/ashen-labyrinth/interface/trail-court.png` 和同目录下的 `trail-waymarks.png`。战斗标记直接取 `art-source/ashen-labyrinth/combat-ui/intent-attack.png`，首领取垂幡守像的 `art-source/ashen-labyrinth/battle-bestiary/veil-idol/parts/mask.png`。

显式执行 `node tools/prepare-trail-art.cjs` 将石廊编码为 JPEG（质量 93，4:4:4），再按各自剪影裁取四个节点、等比缩放并透明补齐到 240×240。导入位置为 `assets/ashen-labyrinth/interface/trail-*`，场景与只读地图通过原有的 SpriteFrame UUID 引用素材。预制件的显式组装入口为 `node tools/build-deck-map-ui.cjs --route-folio`。

每个候选有 144×144 的原生按钮，94×94 的绘画图标从上方受光。当前地点和地标使用 56×56 的绘画，普通历史节点为 40×40。主图与只读图共用素材，石庭原画由视口遮罩裁切并保持宽高比。节点定位和脚印由 `assets/game/presentation/map/RouteMap.ts`、`RoutePoint.ts` 与 `TrailEngraving.ts` 负责。主图的选择从 78% 放大至原尺寸，历时 0.18 秒，系统要求减少动态效果时直接出现。

### 此前的线稿方案

《The end》使用同系列的 Tabler `search` 替换搜刮和补给原先共用的问号。源 PNG 为 240×240，透明轮廓保留，导入时将 RGB 置为白色，由原生 Sprite 指定墨色。新资源为 `assets/resources/ui/map-icons/search.png`，SpriteFrame 为 `bfc05bf4-adf6-417e-9cd3-fe5ab11b5b2c@f9941`，许可证沿用同目录的 MIT 文本。[Tabler 3.53.0 源文件](https://cdn.jsdelivr.net/npm/@tabler/icons-png@3.53.0/icons/outline/search.png)

旧版地图使用这组 62×62 的线稿与右栏图例。非迷宫场景仍可通过 `assets/prefabs/ui/RoutePoint.prefab` 读取原有线稿。

## 2026-11-29 · 共用牌底图集

《The end》游戏和 Web 工坊已实装。源纸纹由 ImageGen 内置工具制作，保存在 `art-source/ashen-labyrinth/combat-ui/card-stock-source.png`，提示词同目录。用 `python tools/author-card-stock.py` 显式打包，输出 1920×600 的 `assets/ashen-labyrinth/interface/card-stock.png` 及原生图集描述 `card-stock.plist`。从左到右是中性、普通、稀有、史诗、传说，单格 384×600。四档沿用边框原图集的内沿遮罩，中性格裁切面板四角。装饰框取既有 `card-rarity.plist`，通过图集原生引用导入。

五格使用同一材质、椭圆形明度渐变与内沿暗边强度，各格按对应框形裁切。牌面净空由左上 (24, 66) 起，名义尺寸 336×510 像素。原生给画布注册 256×400 设计单位，随现有卡面比例缩放并上移 14 个单位，沿用 224×340 卡面基准。`HandCard.prefab`、`RewardCard.prefab` 和 `SelectableCard.prefab` 共用同一遮罩图集和彩绘材质。悬停和选中分别提亮 2.3% 和 4.5%。`card-rarity.png` 提供四档边框，工坊奖励池缩略图使用完整图集单格比例呈现边框。

彩绘源稿 `art-source/ashen-labyrinth/combat-ui/card-vellum-source.png` 为 1024×1536，使用内置 ImageGen 制作，同目录保留生成提示词。`python tools/author-card-stock.py` 配准并输出 768×600 的 `card-vellum.png`。左格为带八角回廊的综合色，右格以公共纸纹和 `card.rules.paper` 调出浅洗，再融入同一张底稿的颜色。每格均为 384×600，两个色格沿用同一套卡面坐标。

`CardPresentation.ts` 通过 `card-paper.effect` 按纸底遮罩剪裁彩绘，用窄渐变混合两个色格。缺省材质取 `theme.json` 的 `card.stock` 和 `card.rules.paper`。正面分界在卡面高度 60%，展开说明时上移到 19%。物资卡按 `CardViewModel.ts` 中共享的版面规则放置分界，跟随画窗底和说明长度。

矩形绘画图集通过 `card-illustration.effect` 的局部坐标做四沿渐融，侧边、顶部和底部的宽度分别为插画的 12.5%、17.5% 和 24.5%。底稿的相应色块从插画边缘透出。透明物品采用图集内原有的透明通道。体力徽章取 `stamina-seal.png`。Web 工坊通过 `card-component.css` 取同一张彩绘和浅纸，奖励池的分界贴合缩略图下缘。普通构建读取已导入素材。[通用规则与实机对照](card-rarity.md)

## 2026-11-28 · 营地陈列与迷宫技能图

《The end》在 `cyb/202611` 已接入原生资源。ImageGen 原稿在 `art-source/ashen-labyrinth/interface/`。空柜台 `keeper-stall.png` 输出为 1440×900 JPEG，绒布裁出 800×190 的托盘内衬。木架边缘从现有仓库绘景裁出，保存在 `camp-shelf-lip.png`。迷宫铜版原稿 `skill-labyrinth.png` 输出为 1350×900 JPEG，以 810×540 的原生图板坐标布置印记与路径。

三种遗物由一张 1774×887 透明原稿 `relic-objects.png` 分件打包。运行图集为 768×256，每格 256×256，物体留有透明护边。SpriteAtlas 帧名直接使用遗物 ID，选择部件与独立详情图复用同一帧。柜台货位的插画上限为 117×117 个布局单位。界面文字、状态与价格由原生 Label 绘制。Pink 导入 SpriteFrame 和 SpriteAtlas 后，使用 `node tools/author-gate-camp.cjs camp-skills camp-warehouse camp-keeper` 单独装配三个场景预制体。

## 2026-11-28 · 守门人商店柜台初版

《The end》在 `cyb/202611` 实装。ImageGen 原稿 `art-source/ashen-labyrinth/interface/keeper-relic-counter.png` 为 1586 × 992 的不透明绘景，工作贴图 `assets/ashen-labyrinth/interface/keeper-relic-counter.jpg` 为 1440 × 900。构图采用安静的暖灯、暗紫摊布与木柜，地图与罗盘、绕铜线的马蹄磁石和半开的黄铜怀表从左至右平放。画面没有烘焙字价，名称、余额和持有状态均取自运行数据。

在 Pink 导入 JPEG 为 SpriteFrame 后，用 `node tools/author-gate-camp.cjs` 装配 `CampRelicShopScreen.prefab`。按绘景上的实物位置绘制点击区域，价签复用 `turn-plaque.png`，物件、热区与价签在宽屏裁切时使用同一坐标系。说明和操作使用独立的安全布局。观察以全屏商店、物资点不足及已持有三种状态为准，画面验收记录在 `docs/designs/ui/ux-review.md`。

## 2026-11-28 · 卡牌稀有度边框

《The end》焦土迷宫已实装。普通暖石平顶、稀有冷蓝单拱、史诗暗紫阴刻、传说明亮的黄金尖拱。运行图集 `assets/ashen-labyrinth/interface/card-rarity.png` 为 2048×1600。上排是四档边框，下排是对应的纯白纸底遮罩，每格 512×800。单格保留透明护边，中心的 448×680 像素为卡面净空。图集原点在左上，卡面净空从 (32, 88) 起。原生显示以 224×340 为排版参照，边框与纸底为 256×400，中心向上偏 14 个设计单位。

`HandCard.prefab`、`SelectableCard.prefab` 和 `RewardCard.prefab` 通过 Pink 导入的 `card-rarity.plist` 绑定同一 SpriteAtlas。卡面内容、纸底状态和边框分层，悬停和选择只染纸底。工坊直接读取同一 PNG。暖石和冷蓝沿用石拱样稿的外圈笔触，史诗使用获选的宽阴刻，传说使用获准的尖角金框。项目构建直接读取已导入的图集。[样稿和规则](card-rarity.md)

## 2026-11-28 · 营地独立页面的近景

《The end》在 `cyb/202611` 使用三个 ImageGen 原稿。原稿位于 `art-source/ashen-labyrinth/interface/`。工作台 `skill-workbench.png` 与仓库 `camp-storehouse.png` 各导出为 1440 × 900 的同名 JPEG，位于 `assets/ashen-labyrinth/interface/`。原生页面按可见视口铺满场景，界面内容单独适配。技能、库存、任务文字均由原生组件绘制。

任务手记 `task-journal.png` 保留透明边缘。裁切外侧空白并缩到 1400 × 845 后沿中央书脊分成 `journal-left.png` 和 `journal-right.png`。另从右页纸张轮廓提取 `journal-leaf.png`，保留与书脊相同的注册位置。翻页时，原生节点依据书脊旋转投影改变纸张宽度、抬起角度和明暗。打开动效约 0.78 秒。减少动态效果时直接显示摊开并写好字的书。主场景使用 `CampSkillsScreen.prefab`、`CampWarehouseScreen.prefab` 和 `CampTaskJournalScreen.prefab`，原生装配见 `tools/author-gate-camp.cjs`。

<details><summary>三件场景素材的生成提示</summary>

工作台原稿

> A 16:10 landscape game environment background, zoomed into the craftsman's training workbench at a quiet dusk medieval gate camp. Warm charcoal plum and muted umber, a soft amber lantern glows only in the upper far left corner, leather wrist guards, punch tools and chalk dust partly visible near outside edges. Camera almost directly over the workbench with a slight rake. A large weathered slate artist's work surface with subtle mottling fills the center of the image edge to edge; uniformly dark and clear throughout the middle 80%, for live skill paths to be drawn by the game. A few faint studies of a clenched hand or footwork only at the far bottom-left border, barely discernible. At the far right edge wooden grain, leather shop apron, folded coarse linen with worn threads. Refined hand-painted gouache environmental illustration, broad angular shapes, warm dusty shadows, still, physical, inviting. Single believable full-bleed scene. No rendered writing, no letters, no cards, no icons, no game HUD, no diagrams or frames.

仓库原稿

> A 16:10 landscape hand-painted medieval supply storehouse interior at dusk for a fantasy camp game, seen straight on standing at a timber counter. Large dark empty space through the center to display collected objects as game cards. A weathered dark wood counter with a sun-worn front edge appears low at 78 percent image height, near eye-level horizontal line. Dim timber shelves in the back receding into purple-brown shadow, rolled canvas and a crate barely visible at the outer edges. A small lantern at far right casts a soft amber pool onto the counter. Quiet matte gouache paint, broad architectural brushwork with softened edges, restrained amber and dusty violet atmosphere, inviting and grounded. No bright central objects, no figures, no labels, no words, no bottles lined up across the middle, no frames or user interface, no books, no cards. Landscape composition emphasizes the long surface and empty middle; leave middle and upper left calm for live game objects and type.

手记原稿

> Game environment prop for a hand-painted dusky amber / dusty plum fantasy camp. Isolated full open field notebook viewed directly from above, spine perfectly vertical at the exact middle, two broad nearly rectangular leaves, wide spread 1.65:1. The thick foxed ochre paper has calm luminous pale oat writing surfaces, dark umber leather binding with frayed corners, short faded russet linen bookmark hanging from the bottom edge. Sparse delicate pencil sketch of a medieval stone gate and a camp lantern only in the lower far left corner of the LEFT leaf and a couple of tiny graphite marks on its outer edge. The upper half of the left leaf and the entire right leaf are clean blank writing space. Soft hand-painted angular gouache edges, fine broken brown linework, gentle lamplit shading at the gutter, mild perspective. A personal traveler's notebook, intimate, tactile, clean at reading scale. No words, letters, symbols, panel frames or type; no table, ground, cast shadow outside its silhouette. All leather edges in view, authentic transparent alpha around whole open spread.

</details>

## 2026-11-28 · 营地火光和燃木声

《The end》已接入主场景。玩家确认当前营地混音，新增场景字迹和构图待试玩。`GateCampScreen.prefab` 的绘景沿用 1440 × 900 的原始 SpriteFrame 和 `gate-camp.mtl`。门缝在原画中的中心取样点为 (777, 450)。宽 1326 设计单位的原生遮罩将这个点、门上字迹和交互区中心一并对准视口的几何中心。绘景、火星、暗角和点击区域共同向左平移 57 单位。窗口缩放保持字迹、受光、火盆和实物的相对位置。火焰取样固定在盆沿上方，火尖的横向与纵向偏移随高度增大。使用独立纹理坐标，原画禁止动态合图。实物受光范围按同一画板描在 `art-source/ashen-labyrinth/interface/gate-camp-light.svg`，以半尺寸导出为 `gate-camp-light.png`。原生组件 `CampAtmosphere.ts` 把五个交互区与局部灯光联系起来。减少动态效果时保留静态受光与选中反馈。

两件营地道具由 ImageGen 绘制，透明原稿位于 `art-source/ashen-labyrinth/interface/camp-journal.png` 和 `camp-countercloth.png`。裁去透明空边并等比缩至 256 像素宽，运行图位于 `assets/ashen-labyrinth/interface/` 同名路径。手记为 256 × 99，SpriteFrame 为 `99c3cd82-c94f-475d-bce7-1b3707a3c252@f9941`。手记翻转后摆在左木墩，页边朝向右方火光。摊布为 256 × 77，SpriteFrame 为 `81a98741-2641-40bc-b2fe-da098ec9c20c@f9941`。两者及五处原生楷体字迹均挂在 `CampPainting/Inscriptions`，对应位置由 `tools/author-gate-camp.cjs` 装配。

<details><summary>两件营地道具的生成提示</summary>

手记原稿

> A single small open traveller’s field journal to sit flat on a low wooden stool just to the right of a quietly burning brazier in a hand-painted dusk camp. Production game environment prop, isolated on a true transparent background, no floor or stool. Near-frontal camera from about 23 degrees above, landscape silhouette roughly 2.5:1, slightly rotated in perspective with the left front corner closer, softly bowed ochre paper, visible centre fold, humble worn dark umber leather cover, a few faint charcoal notes and a tiny sketched route in the left-hand margin, no readable text. Keep most of each leaf quiet. Hand-painted broad angular gouache shapes and softly broken edges as in a muted dusty violet, old-wood and amber fantasy environment painting. Very soft warm firelight from the left on the page edge; shadowed paper is dusty tan, matte, never white. No ornate clasps, props, border, emblem, or ambient glow, no long cast shadow. Whole book visible, clear modest silhouette legible at 80 pixels wide.

摊布原稿

> Single hand-painted game environment prop cutout on genuine transparent alpha. A small, well-used piece of faded aubergine and red-brown canvas folded over the near horizontal rail of a modest trader's table. ONLY the cloth is visible. Viewed almost straight on from slightly above. Wide and low silhouette, roughly three widths to one height. The narrow folded top catches a little warm lamplight at the left. The fabric hangs under its own weight with a softly sagging irregular lower hem, a couple of small nicks and loose short threads, subtle vertical folds at the far edges. The middle of the fabric has gently mottled mid-dark warm umber pigment, kept quiet for later pale handwritten merchant lettering. Brush-painted matte gouache, soft broad planes and dusty violet shadows for a medieval dusk camp painting. Natural subdued values even in the highlights. Asymmetric, handmade cloth, no rod, strings, poles, signboard, hard border, print, lettering, emblem, brass trim, tassels or cast shadow. All edges visible.

</details>

木柴主声来自 AugustSandberg 以 CC0 公开的松木壁炉录音。从高质量预览取 2.0–18.5 秒和 21.25–36.75 秒，交接与循环接缝各做 1 秒等功率交叉淡化，削减 85 Hz 以下的隆隆声和 4.4 kHz 以上的尖响，压软最响的爆裂。处理后的单声道声源保存在 `art-source/ashen-labyrinth/audio/hearth-mono.wav`。[原始录音《Fireplace Burning》](https://freesound.org/people/AugustSandberg/sounds/508844/)

`tools/mix-camp-audio.py` 将炉火放在中央，以循环滤波噪声合成微风和三次轻柔篷布声，环境层的均方根电平比柴火低 17 dB。运行时音轨 `assets/resources/audio/campfire.wav` 为 30 秒、24 kHz、16 位立体声 PCM。`CampfireLoop.ts` 通过 Pink 资源包读取。`GameDirector.onLoad` 在异步加载前注册页面输入监听，进入营地即由 `GameAudio.ts` 请求播放、解码音轨并排入一个循环声源。获准后以 0.021 增益、2 秒淡入播放。各营地面板共用此声源，切换静音、离营和回到页面时按营地状态同步输出。

## 2026-11-28 · 战斗意图的透明插画

《The end》已接入三张独立 SpriteFrame。ImageGen 原稿保存在 `art-source/ashen-labyrinth/combat-ui/`。导出时按透明轮廓裁切，保留抗锯齿边缘，等比居中至 128 × 128。Pink 从 `assets/ashen-labyrinth/interface/intent-attack.png`、`intent-prepare.png` 和 `intent-delay.png` 导入帧，使用线性采样。攻击和蓄势在场景中为 42 × 42 设计单位，暂缓为 38 × 38。双道石刻轮廓较实，略小的显示尺寸使它与前两种图标接近。三个 Sprite 均用白色顶点色还原原画。节点装配在 `tools/battle-hud-art.cjs`，状态绑定在 `assets/game/presentation/ui/EnemyIntent.ts`。

## 2026-11-28 · 两种可变厚度的战斗牌堆

《The end》战斗主场景已接回玩家指定的石拱门原画。抽牌背原画为 300 × 440，弃牌背为 302 × 440，源文件位于 `art-source/ashen-labyrinth/combat-ui/`。运行图 `draw-gate.png` 与 `discard-descent.png` 沿用 240 × 352 的 SpriteFrame 和既有 UUID。两张运行图已与上一版石廊导出的 PNG 逐字节校验。可在 `assets/ashen-labyrinth/interface/` 取图。

`BattleScreen.prefab` 中正面为 62 × 91，朝手牌倾斜 7°。第二、三张分别倾斜 4.5° 和 2°，最多错开 7 个横向设计单位。0 张时牌面略暗，1 张显示正面，2 张露出第二张，3 张及以上露出第三张。数量画在原图底部的数字槽，名称排在牌下。110 × 132 的原生命中区覆盖图像和名称。数量由 `DeckStackGraphic.setCount` 接收，资源装配见 `tools/battle-hud-art.cjs` 和 `tools/author-player-controls.cjs`。

## 2026-11-28 · 神话房间背景的导入与取景

《The end》七张房间原画使用 ImageGen 参照已有的 `light-cut-passage.png` 和 `sunken-lamp-court.png` 绘制。源文件在 `art-source/ashen-labyrinth/battle-bestiary/backgrounds/rooms/`，尺寸为 1585 或 1586 × 992。显式运行 `python tools/author-battle-room-backgrounds.py` 以质量 92、4:4:4 色度采样输出等尺寸 JPEG。Pink 将 `assets/resources/art/battle-rooms/` 的七张运行图导入为 SpriteFrame，图像文件共 1,549,514 字节。

`GameRenderer.ts` 按当前战斗所在地图点解析房间，`RewardScreenPresenter.ts` 按奖励来源解析房间。`SceneAtmosphere.ts` 按需载入对应画作，离开时释放资源引用。读档复用存档里该坐标的房间身份。战斗地面登记在源图高度约 71.55% 处，窗口变化时按实际图像比例覆盖画面。奖励底图、边缘遮罩和选牌遮罩跟随可见窗口尺寸。

原画与实机取景见工作区 `art-source/ashen-labyrinth/battle-bestiary/preview/mythic-rooms/`。原始 PNG 的 OpenViking 目录为 `viking://~/resources/projects/the-end/designs/ashen-labyrinth-battle-bestiary/backgrounds/rooms/`。

## 2026-11-28 · 六种神话战斗演员

《The end》使用 1536 × 1024 的透明原画 `mythic-creatures.png` 和 `mythic-passages.png`。前一张按玩家选定的两次出图逐格保留牛头、独眼、三头蛇和鸟的原始绘画，后一张提供吞潮与合岩两种环境形体。ImageGen 使用项目现有三怪原画作参考。注册脚本从原图分取可见像素，以本部件的邻近颜色补足旋转时会露出的关节。源 PNG 的轻微透明噪声在取样时统一处理。六套部件在注册坐标合成后，与对应的标准化透明原画逐像素相符。

| 原生演员 | 透明拆件 | 作者骨骼 | 攻击接触 | 主要分层 |
| --- | ---: | ---: | ---: | --- |
| 斯廷法洛斯鸟 | 10 | 12 | 0.36 秒 | 两翼、初级飞羽、鸟喙和前后足爪 |
| 独眼石巨人 | 12 | 14 | 0.60 秒 | 单眼头石、肩臂、拳面与腰间垂布 |
| 弥诺陶洛斯 | 14 | 16 | 0.52 秒 | 牛首、两角、双臂、蹄腿与裙幅 |
| 许德拉 | 10 | 12 | 0.64 秒 | 共享盘躯、三条颈链和三个蛇首 |
| 卡律布狄斯 | 11 | 13 | 0.68 秒 | 涡喉、前后潮唇、泡沫带、基座与悬石 |
| 相撞双岩 | 8 | 10 | 0.62 秒 | 两块主岩、磨亮的撞击面、岩足与碎片 |

每种都有可编辑 `.spine`、独立 PNG、轴点登记、Spine 3.8.75 导出数据及 Cocos Prefab。五段动作沿用 `idle / prepare / attack / hurt / death`，待机循环，攻击按唯一的 `impact` 事件结算。卡律布狄斯和相撞双岩原地完成吞吐与闭合动作。所有怪物用自身动作和主角受击显示攻击结果。地面基线为 Spine 的 0，原生点击区域来自中立姿势的可见像素边界。战斗与作者入口分别为 `assets/prefabs/screens/BattleScreen.prefab`、`tools/spine/bestiary-author.cjs` 和 `tools/spine/install-labyrinth-actors.cjs --mythic-bestiary`。

## 2026-11-28 · 战斗 HUD 石材插画

《The end》本轮已接入十五张分离的手绘风格 SpriteFrame。ImageGen 参照石廊与沉灯庭背景生成插画，独立原图保存在 `art-source/ashen-labyrinth/combat-ui/`。运行图位于 `assets/ashen-labyrinth/interface/`，按透明边界居中，采用线性采样。

| 用途 | 资源 | 运行像素 |
| --- | --- | --- |
| 城堡、能量盘、护甲 | `citadel-crest`、`stamina-seal`、`guard-shield` | 前两张 256 × 256，盾牌 160 × 192 |
| 抽牌、弃牌、空背包 | `draw-gate`、`discard-descent`、`supply-satchel` | 牌背 240 × 352，行囊 512 × 512 |
| 导航小像与物资 | `nav-deck`、`nav-satchel`、`nav-map`、`nav-recipes`、`nav-settings`、`nav-stores` | 112 × 112 |
| 顶栏、回合按钮、弹窗 | `nav-lintel`、`turn-plaque`、`field-tablet` | 1152 × 98、448 × 144、480 × 320 |

顶栏和弹窗使用九宫格缩放，固定角点纹样。导航小像保留原画颜色，回合按钮的响应色列在 `assets/ashen-labyrinth/interface/theme.json`。生命、格挡、能量、堆数和按键文案使用原生 Label。资源绑定在 `HUD.prefab`、`BattleScreen.prefab`、`SettingsPopup.prefab` 与 `BattlePilePopup.prefab`。

## 2026-11-28 · 旧地图专用素材与启动画面

《The end》已实装。正式新局的地图是焦土迷宫。复用的原生界面预制体采用焦土迷宫的门前营地和石廊背景，卡面使用迷宫插画图集。

`assets/TheEnd.scene` 的日志页和 HUD 初始隐藏。牌库与日志数据就绪后，由 `assets/game/presentation/GameRenderer.ts` 的首次渲染显示当前存档或新局对应的原生界面。首帧约束由 `tests/native-bindings.test.cjs` 检查。

## 2026-11-27 · 焦土迷宫执灯人战斗角色

本版已接入 Pink/Cocos 主场景。11 月 28 日用户提供的 `standing-reference.png` 是战斗站姿的逐像素依据。原始画稿和早期九件拆件保存在 `art-source/ashen-labyrinth/lantern-keeper/`。本版按 `standing-registration.json` 的可见边界从参考图切出独立纹理。1024×1536 画布以像素 (512, 1520) 对准游戏根节点，每个原图像素对应 0.2875 个 Spine 单位。

运行资源位于 `assets/ashen-labyrinth/lantern-keeper/`。2026-11-29 的主游戏使用 Spine 3.8.75、57 根骨骼、23 个插槽和两页部件图集。战败时双腿的双骨 IK 把脚踝留在站姿位置，右手随肩肘自然下垂。两条裤腿与贴膝的内衬、衣摆共用相邻的骨骼权重。远侧左袖沿用站姿原画，手掌共用同一个腕口与形变网格。放松掌面的画稿由内置 ImageGen 根据原左手套生成，源图和生成提示词与角色拆件一并保存。[左手掌面原稿](../../art-source/ashen-labyrinth/lantern-keeper/left-hand-relaxed.png) · [原画提示词](../../art-source/ashen-labyrinth/lantern-keeper/left-hand-relaxed.prompt.txt)

使用 `node tools/spine/build-lantern-keeper.cjs` 生成资源，`npm run build:web` 导出游戏。`tools/spine/capture-lantern-keeper-pixels.cjs` 在主场景读取实际玩家骨架，固定待机零时刻，将游戏额外显示的悬牌移出比对。黑白两次同姿势读回得到颜色和覆盖率，再由 `tools/spine/compare-lantern-keeper-pixels.py` 逐像素计算全图、可见披风、铜扣、袖口和翻边的差异。

| 动作 | 时长 | 表演与事件 |
| --- | --- | --- |
| 待机 | 2.50 秒循环 | 双脚固定，胸口、手腕与披风后摆错开呼吸 |
| 攻击出牌 | 0.66 秒 | 悬牌停在出牌时的位置，0.42 秒原地碎开并结算攻击 |
| 格挡准备 | 0.58 秒 | 左手收回身前，悬牌保持原位，0.28 秒碎开并结算牌效 |
| 受击 | 0.38 秒 | 髋、胸、头依次后撤，再随披肩回稳 |
| 力竭 | 0.78 秒，播放一次 | 双脚贴地，悬牌于 0.22 秒淡尽，髋、肩、头依次下沉。左肘带动前臂下落，左手指在 0.445 秒完成舒展，手腕在 0.62 秒随前臂垂至腿旁。衣摆在 0.69 秒落稳，失败页和失败读档保持终姿 |

站姿力竭由 `tools/spine/lantern-keeper-motion.cjs` 的 `standingDefeat()` 编排。左腕的额外旋转由 37° 收到 5°。手套的两个视图按腕口、指腹、指尖与指缝配准，使用同一张 59 顶点网格。0.25 秒的中间手形沿指节转动，形变轨迹见 `tools/spine/lantern-keeper-hand.cjs` 和 `art-source/ashen-labyrinth/lantern-keeper/left-hand-registration.json`。实机采样的 33 个时刻里，两个视图的对应顶点重合，所有手部三角面都保持原朝向。终姿时，从腕口到中指尖的方向与前臂相差约 2.2°，髋部下沉 7 个 Spine 单位，双靴鞋底采样点保持原位。1440×900 正常战斗触发力竭，1024×768 减少动态效果模式下读档恢复同一终姿。当前状态为已接入、待玩家试玩。[左手改前与改后逐帧对照](../../output/playwright/lantern-keeper-left-hand-20261129/wrist-review.html)

此前的单膝动作保存在 `kneel`。该动作保留后脚跨步、后膝着地和右手撑地的时序，以及屈膝时裤料的形状修正。动作参考来自玩家提供的终姿与 CMU 真人记录 23_03。[CMU 单膝下跪动作](http://mocap.cs.cmu.edu/search.php?subjectnumber=23&trinum=3) · [Wayne Gilbert 对承重和过渡姿势的讲解](https://www.animationmentor.com/blog/animation-tips-tricks-what-makes-or-breaks-a-good-body-mechanics-shot/)

`tools/spine/lantern-keeper-landing.cjs` 定义足部控制点与单膝动作。`tools/spine/lantern-keeper-reference.py` 登记原画皮面，`art-source/ashen-labyrinth/lantern-keeper/kneel-registration.json` 保存单膝裤腿参考坐标。`art-source/ashen-labyrinth/lantern-keeper/lantern-keeper-spine-3.8.75.zip` 包含可在 Spine Professional 3.8.75 中继续编辑的工程和配套 PNG。此前的单膝修改另存有实机对照。制作参考包括 Brooks Gordon 展示的 PSD 拆件、蒙皮和动画实例，以及 Mega Crit 动画师 Chris 对 Aeonglass 攻击草图和轮廓测试的讲解。[单膝动作历史对照](../../output/playwright/lantern-keeper-fall-review-20261129/frame-review.html) · [《暗黑地牢》角色拆件](https://brx.artstation.com/projects/VAVxX) · [Mega Crit 制作记录](https://megacrit.com/news/2026-7-17-neowsletter-issue-24/)

`CardHover` 随掌上悬牌浮动。攻击和格挡开始时，`SpineActorRig.ts` 将当前实际显示的位置和角度留在 `CastOrigin`。动作期间，整牌和碎片都由这根骨骼承载。碎裂关键帧沿纸面纹理换成四块相接的碎片，发出一次 `impact`。碎片短距离散开，并在 0.18 秒内消散。回到待机后悬牌重新浮动。牌效仍由 `GameDirector.ts` 提交 `play-card` 命令。状态为已接入主游戏，供试玩。[攻击实机预览](../../output/playwright/lantern-keeper-card-shatter-20261129/attack.webp) · [格挡实机预览](../../output/playwright/lantern-keeper-card-shatter-20261129/prepare.webp)

## 2026-11-26 · 焦土迷宫羊皮纸底图

用户确认素羊皮纸样式。`assets/ashen-labyrinth/interface/route-parchment.png` 是 Codex 内置 ImageGen 产出的 768×2048 原始 PNG，纸色参考 `assets/ashen-labyrinth/paper-back.png`。文件和输出原稿逐字节一致，SHA-256 为 `193d2021f23dd424dc9d8c6211b3354ddc0043f588ee672c5ecf90698adbb228`。

`RouteMapPanel.prefab` 与 `RouteMapPopup.prefab` 绑定同一个 SpriteFrame。`RouteMap.ts` 把底图放在滚动内容根节点上，由原生裁切区域裁切，随内容滚动。`RoutePoint.ts` 在纸面上使用深色文字和图标，状态沿用原生选路模型。验收检查两种桌面尺寸的对比、滚动位移和单击节点。

生成提示词

> Edit the supplied game card paper by transforming its parchment material into a full-bleed 3:8 tall vertical map paper strip. Keep its warm light honey-beige paper tone and restrained natural grain. Remove the card frame and the geometric symbol. The result is an entirely blank flat sheet of clean antique parchment with softly aged edges, very fine vellum fibers, and two or three understated horizontal fold creases. Uniform bright warm beige center for dark game route lines and labels. No map drawings, no contour lines, no objects, no ornaments, no logos, no writing, no numbers, no symbols, no wooden frame, no tabletop, no shadows outside the paper. It is only the paper that a map would be printed on. Entire image covered by parchment with subtle edge aging, suitable for a long vertical game UI scroller.

## 2026-11-26 · 焦土迷宫地图节点图标

The end 用户要求使用现成的节点图标。`assets/resources/ui/map-icons/` 收纳 Tabler Icons v3.53.0 官方 PNG。原图为 240×240 透明底，运行副本仅反转 RGB 将黑线换成白线，保留原图形和 Alpha，进入地图后由 Sprite 按节点状态着色。资源目录保留官方 MIT 许可证。 [Tabler Icons PNG](https://github.com/tabler/tabler-icons/tree/v3.53.0/packages/icons-png) · [MIT 许可证](https://github.com/tabler/tabler-icons/blob/v3.53.0/LICENSE)

| 资源 | 地点类型 | Tabler 原名 |
| --- | --- | --- |
| `battle.png` | 战斗 | `swords` |
| `elite.png` | 强敌 | `skull` |
| `rest.png` | 休整 | `campfire` |
| `unknown.png` | 补给和搜刮 | `question-mark` |
| `home.png` | 营地 | `home-2` |

五张 SpriteFrame 居中注册，由 `assets/prefabs/ui/RoutePoint.prefab` 绑定，用 `assets/game/presentation/map/RoutePoint.ts` 以 62×62 逻辑单位显示。交互与只读视图共用同一图标尺度，主图继续通过原生按钮响应。验收检查 Pink/Cocos 导入、共享问号图标、主图与只读地图滚动、两种窗口尺寸及单次点击结果。

## 2026-11-21 求生者单件制作 · 脸部精修参考

按部件制作，第一件为青年脸部与颈根。脸模校形以精修侧光稿的眼睑、鼻翼、唇缘、耳廓为直接对照，用对应的 16 位正交深度确定距离。人物造型、绑定与三渲二动作分阶段验收。

精修稿及两张 768 × 710 单通道深度裁切保存在 [脸部参考目录](../../art-source/ashen-labyrinth/battle-survivor/model/parts/01-head/references/)。`face-detail-review.png` 并列同一局部的精修侧光稿、原深度再照明及新深度再照明。裁切相对于定稿头部面板的坐标、线性深度编码、源文件哈希与方向光校验见 `reference.json`。这组资料的美术状态为待审阅。

## 2026-11-21 青年求生者正交深度参考

本组资料供 Blender 角色校形使用，状态为待美术审阅。头部取自用户定稿的 `head-turnaround.png`，全身取自腿部加长后的 `turnaround-golden-master.png`。头部原尺寸为 2076 × 758，全身原尺寸为 5539 × 3467。两张整图和正面、朝画面右方的侧面、背面各自的单图位于 [模型深度参考目录](../../art-source/ashen-labyrinth/battle-survivor/model/depth-guides/)。

数据采用 16 位单通道线性 PNG。数值 0 表示背景，32768 表示相机轴的相对原点。其余有效灰度在三个方向和两个尺寸之间共用全身高度的 −0.22 至 +0.22 范围，较亮的位置更靠近对应相机。在 Blender 中按 Non-Color 读取，沿相机轴对照可见表面。裁切、符号、原稿哈希、面部配对点和校验结果见同目录 `guide.json`。

可将 `Survivor-depth-reference.blend` 中的「头部 · 正交深度参考」或「全身 · 正交深度参考」集合作为参考追加到角色工程。六张纹理已打包到该文件并按当前模型的单位对齐。Blender 4.5.15 重读参考库时逐张核对了文件哈希和一个 16 位像素样本。

先以鼻尖、下巴、耳轮及外轮廓核对正交位置，再检查眼睑、围巾与披风的层次。头发下面的头皮、披风里面的肩背和被遮住的远侧肢体仍需推定。预览中的侧光图由深度梯度生成。游戏演员、绑定与动作另行验收。

## 2026-11-20 青年求生者持牌左手

R3 把左手腕、纸牌夹持点登记到同一坐标系，拇指在牌前，食指在牌后，中指有独立屈伸。肘端布褶连续承接前臂，撑地时使用手掌真实轮廓求接触高度。35 张透明图像与 45 根骨骼保存在 `art-source/ashen-labyrinth/battle-survivor/spine/survivor.spine`。以 `spine/preview/left-hand-motion-r3.gif` 与 `spine/preview/left-hand-comparison.png` 核对袖口和手指，验收明细在该目录的 `verification.json`。

## 2026-11-20 青年求生者动作复审

动作修订以黄金腰线版右侧面为造型基准。肘、膝按身体关节重新绑定，衣料跨关节变形。手在匣口取牌，离手继承手腕速度，已经飞出的牌可以独立于受击播放。倒下动作记录了衣摆接地变形和分时落脚。工程保留五段人物主动作和两条持牌辅助轨道。修订记录见 `art-source/ashen-labyrinth/battle-survivor/spine/motion-review.md`，可编辑包为 `art-source/ashen-labyrinth/battle-survivor/survivor-spine-3.8.75-r2.zip`。

## 2026-11-19 焦土迷宫青年求生者骨骼动画

战斗演员以黄金腰线三视图的右侧面拆件。静置时核对头肩与腿部比例，持牌站姿在 `idle` 时间线展开。32 张透明图像对应 37 根骨骼、33 个插槽、3 片加权披布和 2 条腿部 IK。卡牌在 `attack` 第 0.36 秒离手，第 0.58 秒命中。角色工程位于 `art-source/ashen-labyrinth/battle-survivor/spine/survivor.spine`，原生 Prefab 位于 `assets/prefabs/actors/AshenSurvivor.prefab`，独立动作场景为 `assets/SurvivorSpineReview.scene`。同目录 `verification.json` 和 `delivery.json` 分别记录实播与异地解包复核。动作的视觉状态为待评审。

## 2026-11-19 焦土迷宫怪物与战斗背景

本轮造型以用户最后提交的三怪原图为准。灰灯蛾、叩石螯、垂幡守像的可见部位从该图分取。翅根、螯指和披布转动时会揭开遮挡，关节内部用独立补绘纹理补足。脚底基准、插槽顺序、各部件的轮廓来源和旋转中心记录在各自的 `parts-register.json`。

| 怪物 | 透明 PNG（含专用衬层） | 骨骼及控制 | 攻击节奏 |
| --- | ---: | ---: | --- |
| 灰灯蛾 | 16（1 张衬层） | 17 | 收翼后俯冲，0.43 秒接触 |
| 叩石螯 | 14（2 张衬层） | 16 | 抬螯、合指，0.55 秒接触，两条近侧腿使用 IK |
| 垂幡守像 | 18（4 张衬层） | 16 | 石座固定，收袖后原地挥臂。原版攻击全长 1.24 秒，0.68 秒的 impact 结算一次伤害，垂幡随双段加权骨骼摆动。 |

每只怪提供 Spine 3.8.75 编辑工程以及待机、预备、攻击、受击、死亡五段动作。资源包还包含折光回廊与沉灯井庭两张空场背景，构图保留左右站位及手牌区。原生播放记录见 [制作与播放核验](../../art-source/ashen-labyrinth/battle-bestiary/verification.json)，目录和使用方式见 [战斗素材包](../../art-source/ashen-labyrinth/battle-bestiary/README.md)。

## 导入顺序与边界

读取当前 `.pink/settings.json`，使用 `tools/pink.cjs` 选择已安装 SDK。新图集由 Pink 导入分配 UUID 后再编写动画/Prefab；已有 `.meta` 和 fileId 原位保留。普通 `npm run build:web` 不调用素材或布局生成工具。
