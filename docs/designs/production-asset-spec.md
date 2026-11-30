# The end 素材生产与原生接入规格

## 2026-11-30 · 工作台技能浅浮雕

《The end》在 `feat/mgq/202611` 已实装。石板与分支继续使用三张原画的木框投影。每枚技能印底部的接触点固定，印面朝正面补偿原压缩量的 55%。见光边、近端薄边和贴地阴影由原生 Graphics 绘制。原图集继续提供图案与笔触。分支的端点由可见印缘反投到石板，半透明印心内能看清原有图案。印面与金环位于 `SealFace`，题字位于按钮表面单独的 Label 上。装配后保留了原有的 222 个预制体标识。

题字按两倍字号生成字形纹理，再以一半等比尺寸显示。依据实际逻辑像素调节字号，较小窗口以 18 像素为阅读目标，低于 24 逻辑像素的题字使用较重字形。实现见 `assets/game/presentation/ui/WorkbenchPlane.ts`、`assets/game/presentation/ui/CampSkillTree.ts` 和 `tools/author-gate-camp.cjs`，专项断言见 `tests/workbench-plane.test.cjs`。

## 2026-11-30 · 工作台透视与墨层

《The end》当前 Pink 工程为 `feat/mgq/202611`，主场景 `assets/TheEnd.scene`。标准、竖幅、超宽幅在各自九宫格的固定角部登记后缘和前缘。运行时依据这四角与灯座的椭圆参考，得到石板的消失方向和局部压缩。每个原生技能按钮使用 `UISkew`、比例和转角承载整个印记，选中环、技能名与金点继承同一变换。分支的两侧笔边从板面曲线上投出，起笔绕过根节点名。实现见 `assets/game/presentation/ui/WorkbenchPlane.ts`、`CampSkillTree.ts` 和 `tools/author-gate-camp.cjs`。

`art-source/ashen-labyrinth/interface/skill-objects.png` 继续作为三枚墨印原稿。显式运行 `node tools/prepare-camp-window-art.cjs --ink-only`，按亮度保留浅色笔触，将最暗的墨底覆盖降到原来的 38%。图集继续使用 768 × 304 的 `assets/ashen-labyrinth/interface/skill-objects.png`，旧帧名与枢轴可直接复用。验证记录见 `docs/game-studios-evidence.json`。

## 2026-11-30 · 营地与工作台的窗口取景

《The end》已接入主游戏，实机观感待玩家确认。营地的互动底图仍为 1440 × 900 的 `gate-camp.jpg`。内置 ImageGen 参照该底图画出纵向扩景 `gate-camp-surround.png` 和横向扩景 `gate-camp-wings.png`。天空、前景、左翼、右翼分别输出 720 × 676、720 × 676、281 × 450、339 × 450 的 JPEG，按原画半分辨率登记。与主画面的交界留 1 个输出像素的搭边。原生装配由 `GateCampScreen.prefab` 引用，门缝、灯光、摊位和五个入口共用原来的营地坐标。

工作台的标准图为 1440 × 900。以它为参考另画 3∶4 的 `skill-labyrinth-portrait.png` 和 3∶1 的 `skill-labyrinth-panorama.png`，分别输出 810 × 1080 和 1800 × 600 的同名 JPEG。三张背景各自登记九宫格边距，使灯、护臂、面具和粉笔各按原有比例显示。窗口宽高比小于 1.10 选竖幅，大于 2.20 选超宽幅，其间使用标准图。三种取景共用同一个 `CampSkillsScreen.prefab` 及技能墨印。

原稿位于 `art-source/ashen-labyrinth/interface/`，运行资源位于 `assets/ashen-labyrinth/interface/`。用 `node tools/prepare-camp-window-art.cjs` 显式输出六张贴图。Pink 导入后，用 `node tools/author-gate-camp.cjs camp camp-skills` 单独装配这两个页面。

<details><summary>四张扩景与取景原画的生成提示</summary>

营地纵向扩景使用带定位的画布与营地底图。

```text
Precise environmental OUTPAINT for a responsive video game camera. Reference 1 is the EDIT TARGET: a tall portrait canvas 1040 x 1760 containing an original small, locked rectangular painting at the centre at x=132..852, y=655..1105. All the transparent space around that rectangle needs to be painted. Reference 2 is that exact immutable original provided at full resolution for visual matching. Return ONE full-bleed OPAQUE 13:22 portrait illustration. Preserve the existing rectangle at the reference 1 position and size: do NOT zoom it out or in, do not vertically move the camp, change the scale of the tents, or reimagine the gate. In particular the central slit of the stone gate must stay at the exact center of the entire portrait, the fire basin at x=44%, y=57%, bench at x=24%, y=55%, and keeper and storeroom in the same places. Paint all of the surroundings as the natural continuation of the existing brushstrokes. Top: the towering wall already stops inside the central rectangle; immediately beyond its top margin continue the SAME muted dusky pink/mauve cloudy sky, clouds subtly curling away, open quiet vast sky up to the top. Bottom: immediately beyond the existing near flagstones continue the SAME hand-painted stone courtyard, increasingly broad irregular dark dusty mauve slabs, small dry grass and chipped stones near side margins, a few warm edge highlights, unobstructed quiet foreground path fading cooler near the viewer. Left/right: naturally continue the edges of the campsite into ambient ochre stone, sparse ruins and the tent sides already there. No new characters, duplicate tents, second gateway, additional workbenches, new furniture, additional fire, columns, banners, readable marks, text/UI or picture frames. No black bars, artificial vignette, mirrored texture or blurry filler. Full bleed. Perfectly match the supplied game's matte gouache planes, desaturated plum shadows and warmly lit edges, original eye level, perspective and sparse painterly detail. This new artwork is the quiet overscan around the playable original, NOT a new design for the centre. The result needs to appear like a single continuous much taller painting.
```

营地横向扩景使用营地底图。

```text
OUTPAINT the LEFT and RIGHT of the provided original game illustration so it also works for ultrawide displays. Return one very wide panoramic painterly game background, around 3:1. Keep the supplied 16:10 painting in the precise CENTER, same camera, horizon, tents, split gate and brazier. The existing composition in the central 55 percent of the panoramic width should remain as close to the original pixels as possible, no other persons or gameplay objects. Extend outward from the left canvas shelter into unoccupied tent exterior, a low broken wall and the violet ashen stony clearing, and from the right storage tent into its trailing canvas, a winding stone sidewall and quiet paved ground. Sky extends evenly on top. No more stations, lamps, doorways, fires, figures, copies of those in frame, text, markers, overlays or labels. Unobtrusive atmospheric scenery rather than focal objects. Identical original matte gouache game painting, blocky warm side light, restrained ash-lilac and dusk-rose shadow. Continue edges so all flagstones, perspective and awnings join seamlessly. This is a scenery border for the immutable game art. Full bleed, opaque, ultra-wide landscape output.
```

工作台两张取景均以已接入的横版工作台为参考。

```text
This is an aspect-ratio adaptation of ONE existing painted game menu background for The End. Use the supplied WORKBENCH painting as a strict reference: the exact same ash-plum charcoal slate with narrow timber edging laid on old wooden worktable, small amber-glass work lamp at the upper left, worn cut-off leather bracer at the far left and folded cloth at the far upper right, single short chalk at the bench's near bottom lip. Gate outline is an extremely faint rubbing INSIDE the slate at upper left. The quiet original masked lantern keeper with the tiny amber cheek mark is drawn in faded charcoal INSIDE the upper right of the slate. Re-compose and paint space needed for a different shaped window: the lamp, mask, chalk, and texture have their real proportions. No nonuniform stretching or streaking, seamless natural timber and chalk texture. The board should still span the shot, with its left and right wooden rims clearly visible about 5–8% in and the far ledge at 11–14% from the top, the near ledge at about 88–91% from the top. Leave a quiet dark uninterrupted area in the entire middle and lower 55% of the slate for skill emblems. Original matte gouache brushwork and dusk lighting, keep the natural human mask sketch faint, no actual person outside the slate. Absolutely NO symbols, UI, diagrams of nodes, lettering, writing, cards drawn as interactive elements, labels, circles, ink lines connecting nodes, frames for UI, or changes to the setting. Full bleed, opaque. Create a tall 3:4 (0.75 width/height) portrait painting designed for tablet and phone. The slate itself is upright, an ordinary physical portrait format drawing board, NOT a distorted stretched landscape. Allow real, softly varied ashen stone texture over the large central surface. Place the lamp and the face in the upper portion as in the reference with the face's full mask above the top 41% of the whole image. The chalk remains near the bottom right of center.
```

```text
This is an aspect-ratio adaptation of ONE existing painted game menu background for The End. Use the supplied WORKBENCH painting as a strict reference: the exact same ash-plum charcoal slate with narrow timber edging laid on old wooden worktable, small amber-glass work lamp at the upper left, worn cut-off leather bracer at the far left and folded cloth at the far upper right, single short chalk at the bench's near bottom lip. Gate outline is an extremely faint rubbing INSIDE the slate at upper left. The quiet original masked lantern keeper with the tiny amber cheek mark is drawn in faded charcoal INSIDE the upper right of the slate. Re-compose and paint space needed for a different shaped window: the lamp, mask, chalk, and texture have their real proportions. No nonuniform stretching or streaking, seamless natural timber and chalk texture. The board should still span the shot, with its left and right wooden rims clearly visible about 5–8% in and the far ledge at 11–14% from the top, the near ledge at about 88–91% from the top. Leave a quiet dark uninterrupted area in the entire middle and lower 55% of the slate for skill emblems. Original matte gouache brushwork and dusk lighting, keep the natural human mask sketch faint, no actual person outside the slate. Absolutely NO symbols, UI, diagrams of nodes, lettering, writing, cards drawn as interactive elements, labels, circles, ink lines connecting nodes, frames for UI, or changes to the setting. Full bleed, opaque. Create an ULTRAWIDE landscape panoramic painting, three times wider than high (3:1). It is a real unusually wide wooden workbench and a long slate, viewed from the same slightly raised camera. Extend the slate, rims and wood with individual brushmarks, never a stretched or repeated texture. Keep the lamp and bracer at the visible left end and the cloth at the right end. The ghosted gate rubbing sits in the left third and the faint charcoal mask in the right third. Calm darker centre, extra wood around the outer ends.
```

</details>

## 2026-11-30 · 工作台石板、技能墨印与详情插画

《The end》技能工作台已接入主场景，玩家确认保留圆印造型与分支，实机桌面构图待试玩。内置 ImageGen 先参照 `gate-camp.jpg` 与 `standing-reference.png` 绘制工作台近景和执灯人修习图，再合成为 1585 × 992 的 `art-source/ashen-labyrinth/interface/skill-labyrinth.png`。运行版 `assets/ashen-labyrinth/interface/skill-labyrinth.jpg` 为 1440 × 900，沿用原有 SpriteFrame UUID。标准构图和两张补充构图共用圆印与连线，选图与分片边距见本页的窗口取景记录。

`art-source/ashen-labyrinth/interface/skill-objects.png` 是 2172 × 724 的透明原画。三枚圆印按等宽格等比缩进 252 × 252 帧，四周留透明护边。运行图集 `skill-objects.png` 为 768 × 304，`skill-objects.plist` 的帧名使用技能 ID。第四帧 `ink-stroke` 取自靴底下方原画坐标 (194, 537) 的 322 × 35 笔触，以笔迹亮度提取透明度，供详情标题和学习操作复用。详情的脚步、防御和抽牌图沿用 `illustrations.plist` 内的 `lab_step`、`lab_steady` 和 `lab_open`。

Pink 导入图集后显式运行 `node tools/author-gate-camp.cjs camp-skills` 装配技能页。运行时由 `assets/game/presentation/ui/CampSkillTree.ts` 绘制前置线并更新选中、学习和资源状态。

<details><summary>两张原画的生成提示</summary>

工作台底图由营地工作台近景与执灯人灰紫拓绘两张研究稿合成。

```text
Precise art-directed compositing edit for original hand-painted game The End. 16:10 landscape, no text or UI. REFERENCE 1 is the physical camp workbench/environment, its hand-painted gouache style and ash-mauve/ember palette. REFERENCE 2 is the existing graphic design to bring ONTO the workbench. Retain the muted dark charcoal training folio surface, a light architectural rubbing of the split gate on the left, and a quiet original masked keeper portrait on the RIGHT as a drawing actually made on the physical material. Compose a new, clearly legible, single full-bleed painting of the camp's wooden WORKBENCH, as if standing at the desk and looking down. Mostly overhead with just enough oblique angle to show the worn wooden near edge and thickness, strongly tangible tabletop. The large nearly horizontal worn dark-plum slate training board is physically laid on that table, taking about 82-88% of the width and 78% of the height (top edge about 14% of image height, bottom edge around 91%). Make its dark writing area very broad, near rectangular in low perspective so future flat circular ink seals read as ink on it. A narrow but unmistakable dark timber frame around it, scuffed side grain and perspective seams, at bottom a visible thick timber front lip. A little memo sheet/cloth under the right edge; closely grouped props confined to the outer 8% edges, not on the interactive field: partially cropped matte leather forearm guard and small plain amber-glass worklamp in upper left casting a warm pool on wood, chunky chalk stub and chalk crumbs at the front, a folded muted cloth at upper right. Physical contact shadows under the board. Almost no distant scenery; the whole screen unmistakably takes place ON THE WORKBENCH. The split gate should be a faint diagram rubbed into the left half of the slate, receding in low contrast. Add the keeper only as a faint charcoal portrait drawn into the slate at the upper right (head around 75% of full image width, 32% height). Confine the entire portrait to the INSIDE of the board; chalk pencil contours, rubbed graphite hatching and some erased areas, much darker and less dominant than reference 2. A tiny dusting of amber in the mask cheek; no actual person standing behind or above the table. The left and central 60% of the slate must be a dark uninterrupted quiet field available for dynamically rendered UI, and lower right available for a separate note. Large flat hand-painted planes, ash violet and grey-pink, weathered dark umber, few warm highlights with cool purple ambient shadow. Harmonize painterly craft of the camp art, broad simple animated-film brushwork, rugged tactile surfaces. No etched copper plate, intricate maze, bright orange, gold filigree, bright parchment, modern vector graphics, labels, symbols, circular marks, lines connecting nodes, typography or fake writing. The skill tree itself will be drawn by the game engine, so paint none of it. The workbench is the framing and protagonist for this shot.
```

墨印使用透明背景。

```text
Production game UI art asset: precisely three ivory dry-brush pictogram emblems arranged in one straight horizontal row on genuine transparent background, a WIDE 3:1 sheet. Only three equal-size circles, centered at 1/6, 1/2 and 5/6 of width, fully visible with generous empty gutters, not touching. Each is a handmade circular charcoal ink seal: a filled very dark soot-plum circular wash with subtly irregular feathered edge, bordered by a single continuous worn pale grey-ivory hand-brushed ring. Inside each disk, a highly legible bold pictogram painted in warm ivory dry-brush strokes. LEFT seal: profile of a traveller's boot planting firmly onto the ground, toe to the left, 2 horizontal short grounding brush strokes beneath the sole, simplified silhouette. CENTER seal: unmistakable pointed shield with a central stroke/ridge and one short oblique incoming mark stopped at the edge, a graphic for defence. RIGHT seal: a fan of three slightly overlapping slim playing CARDS with outward flick gestures, only their top corners and one central simple vertical stroke visible, representing drawing an extra card; NO numerals or suit symbols. SAME quiet hand-painted line weight and circular diameter for all three. Original gouache and dry-brush ink emblem system of an ash-and-lantern survival game. Very simple strong silhouettes and lively uneven widths, warm bone on near-black. Emblems will each be seen at 58 pixels so clarity and a bold inner glyph are paramount; give each glyph space inside its ring, do not overdistress. No separate shadows, calligraphy, lettering, numerals, words, control symbols, checkmarks, extra icons, arrows, gold accents, dots signifying levels, drop shadows, gradients, metallic or 3D medallions, square borders, ornate decorations or surrounding paper. Alpha transparent outside the three disks; dark solid fill within disks. One emblem per equally wide cell.
```

</details>


## 2026-11-29 · 地下迷宫的十套战斗演员与环境

《The end》怪物制作分支已接入十套原生 Spine 3.8.75 演员。每个演员都有 ImageGen 原始透明画 `painting.png`、规范化的 `master.png`、独立拆件和轴点登记、可编辑 `.spine`、实际导出的图集、Cocos Prefab 及战斗绑定。画面保留原始宽高比，可见部分长边规范为 500 像素，四边各留 6 像素。每只采用 9 至 11 个独立图像插槽，固定落脚基线与游戏显示宽度。部件按中立站姿重组后逐像素核对透明度和颜色。

作者轨道包括待机、蓄势、攻击、受击和死亡。玩家确认原地发力也可算作攻击。每次出手在唯一的 `impact` 帧结算，主角在同一帧受击或显示格挡。原地演员设置 `stationaryAttack`，整段攻击保持战斗站位。扑咬、冲锋和俯冲的演员使用 `Approach` 轨道，根据主角轮廓确定接近距离。本批近身动作的接触姿势停留 0.09 秒。登记见 `tools/spine/underground-bestiary.cjs` 与 `tools/spine/underground-motion.cjs`。

风神皮囊的 11 个插槽由 15 根骨骼控制。袋腹和侧片共用按原画坐标登记的两块加权网格。待机时袋身呼吸，攻击时后侧袋壁先鼓起，风压随即传到朝向主角的前侧袋壁。前壁在 0.42 秒绷紧时结算一次伤害，0.84 秒收势。下摆和扎口固定，两根绳尾错拍回摆。倒下时袋腹逐渐瘪下，绳结落稳。对应工程为 `art-source/ashen-labyrinth/battle-bestiary/bag-of-winds/bag-of-winds.spine`。

六张地下房间原画位于 `backgrounds/underground/`，配合沉水窟、沉潮井和沉灯庭组成九张战斗背景。地图使用 768 × 2048 的地下测绘羊皮纸。显式运行 `python tools/author-battle-room-backgrounds.py` 生成运行图，已发布房间的资源 UUID 继续复用。新演员与已有演员共用 `tools/spine/bestiary-author.cjs` 和 `tools/spine/install-labyrinth-actors.cjs`。

## 2026-11-29 · 执灯人格挡反馈

《The end》已实装。焦土迷宫里，执灯人通过收掌出牌触发格挡牌效，血条旁的盾形计数显示当前格挡。完全抵消敌方伤害时显示「完全格挡」浮字。旧盾形预制体 `BlockBurst`、主场景引用和获得格挡时的数值浮字已移除，露出角色动作和碎牌。原先共用盾形特效的抽牌、装备与敌方蓄势提示直接显示浮字。实现在 `assets/TheEnd.scene` 和 `assets/game/presentation/GameDirector.ts`。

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

《The end》已实装。正式新局的地图是焦土迷宫。灰烬街区的旧场景背景与退潮盐原的背景、角色、卡图集及原画已从工程移除。复用的原生界面预制体采用焦土迷宫的避难所和石廊背景，卡面使用迷宫插画图集。历史场景存档仍由现有读取器处理，旧角色骨骼由共用预制体提供。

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
| `home.png` | 避难所 | `home-2` |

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

## 2026-11-18 · 盐原素材接入

已实装三幅场景原画、三张角色贴图及一张 4 列 × 3 行的卡图集。生产原稿位于 `art-source/tide/`，输出位于 `assets/resources/tide/`。普通构建直接读取已导入资源。更换角色原稿后，按原始画布像素调好注册点，再显式执行 `node tools/author-tide-art.cjs`。脚本导出 Spine 3.8 网格、骨骼、五段动作、事件、接触几何和卡图 plist。所有资源通过 Pink 生成的 .meta 与正式 Prefab 引用接入。

旧潮闸主角的远程动作使用 release 与 impact 两个事件。闸轮的历史工程保留事件，敌方攻击表现由自身动作和主角受击承担。巡标机采用实体接触点。角色、仪器和地面位置分别由网格、接触骨骼和基线控制。实际游戏中的判定见 `SpineActorRig.ts`、`ActorPresentation.ts` 与 `GameDirector.ts`。

- 项目：The end，Pink/Cocos 4.0.0-beta.1，Web desktop。
- 日期：2026-11-15，Asia/Shanghai。
- 状态：本轮背景与材质规格已实施并导入原生游戏；角色动作规格继续作为后续制作依据，不表示本轮增加了人物绘制帧。
- 美术依据：`docs/designs/art-bible.md`；动作现状：`docs/designs/character-style-exploration/sketch08-sequence-plan.md`。
- 归档：viking://~/resources/projects/the-end/designs/production-asset-spec.md。

## 资源规格表

| 资源族 | 当前源文件与尺寸 | 消费者 | 生产与验收约束 |
| --- | --- | --- | --- |
| 08 三角色原画 | `assets/resources/actors/sketch08/master08-thin.png`，1536×1024 | 三份 rig、Player/Wanderer/BruteActor 原生 Prefab | 固定人物造型、配色和装备；透明区、切片和显示比例以现有资源为基准，不逐帧按人物边界重新缩放 |
| 待机 | `assets/animations/sketch08/Sketch08_*_idle.anim` 与 `*-rig.json` | 原生 Animation、ActorPresentation、StableActorSprite | 3 秒循环、局部呼吸；24 个浮点关键帧与绘制帧数分开记录，头/脚不漂移 |
| 攻击/受击/倒下 | `assets/resources/actors/sketch08/*-attack/hurt/death.png` 与原生片段 | 主游戏角色和 ActorMotionReview | 当前每段 8 张序列；后续帧数按动作设计确定，不能用复制帧或变形插帧替代同造型的真实动作质量 |
| 街道 | `assets/resources/art/field-sketch-street-v2.png`，1585×992 | MapScreen、BattleScreen | 已减少碎线与锈斑；保留构图和人物比例，配合场景接触阴影检查正常/较小桌面 |
| 站点外景 | `field-sketch-depot-v2.png`，1585×992，同上目录 | JournalScreen、RewardScreen、FailureScreen | 参照新街道的线条、色块和材质；简化栅栏、远景与地面，保留入口局部灯光 |
| 避难所 | `field-sketch-shelter-v2.png`，1586×992，同上目录 | RestScreen、ShelterScreen、DayTwoScreen | 简化重复墙板与道具细节；保留睡眠区、窗景和工作台，统一环境光 |
| 卡牌与物品 | 既有手绘物品及 `assets/resources/ui/field-card-theme.json` | Card/RewardChoice/InventoryRow | 卡牌资源规格 224×340，标题 20、正文 16、次级 13；这些是卡面坐标值，实际扇形手牌会缩放，必须实机读牌 |
| HUD/按钮/面板 | 既有原生 UI Prefab 与同一主题 | HUD、ConfirmPopup、InventoryPopup 等 | 图标、文字、纸面分别维护；正常/悬停/焦点/按下/禁用/忙碌/确认状态可辨认；实色文字不套厚描边 |

表中背景的简写文件名均位于 `assets/resources/art/`。不存在“本轮新画了更多动作帧”的交付声明。

## 人物动作交付单

每次只选择一个角色的一段动作进入制作。交付前记录：动作意图、预备/接触/回收的时间、帧数、循环规则、可中断点、命中事件和死亡末帧。

1. 同一动作整段用固定画布、切片尺寸、脚底注册点、边距和比例；不按每帧身高独立归一化。
2. 拿 08 原图核对脸、衣物缺口、背包、刀和手的体积，逐帧与接触表一起检查。动作末尾回到待机时不能换人或跳高度。
3. 攻击保留一次命中回调。规则仍经 GameSession 执行，动画只给表现时点；动画结束不能重复造成伤害。
4. 输出透明 PNG、图集来源、分帧清单、原生 `.anim` 和可编辑 Prefab 引用。不要把不透明底纸烘焙到角色里。
5. 正常速度、半速、暂停/恢复、受击返回、死亡停帧、减少动态效果逐项记录；帧表与截图不能替代播放观察。

评审场景的 430/465/500 显示高度是该场景的历史基准，不能直接覆盖主游戏的比例。主游戏以现有 Prefab/场景实例为准；首次应用已对 414 份运行代码与资源建立哈希基线。

## 导入顺序与边界

读取当前 `.pink/settings.json`，使用 `tools/pink.cjs` 选择已安装 SDK。新图集由 Pink 导入分配 UUID 后再编写动画/Prefab；已有 `.meta` 和 fileId 原位保留。原生序列化结构依赖当前 SDK，升级引擎后复验，尤其是隔离在 `StableActorSprite.ts` 中的网格桥接。

当前贴图不全是二次幂尺寸；是否使用图集、压缩、过滤与 mipmap 要按实际用途和平台验证。背景不得为了套通用规范而被拉伸到方形。普通 `npm run build:web` 不调用 `tools/build-actor-review-assets.cjs` 或布局重生成工具。

素材提示词、来源图和生成结果分开记录。图片编辑用适用的图像工具；像素分析、切片元数据与原生引用工具不能被描述为已经重画素材。

## 本轮实际交付

三张 v2 PNG、三份按真实尺寸编写的 plist 和 Pink 分配的元数据均已放入 `assets/resources/art/`。先导入新资源，再从实际 `.plist.meta` 读取 cover UUID，最后更新八份场景 Prefab；不根据旧图集猜测新 UUID。新旧背景均保留，人物源文件保持原字节。

场景接触阴影作为独立原生组件与节点维护，位于演员所在 World 内，原地跟随根节点脚底；旧实例阴影停用，演员 Prefab 本体不变。牌堆读取 field-card-theme 的纸色，卡牌、面板、背包和按钮按同一材料关系修订；地图禁用状态保留信息的完整透明度。

执行入口是 `node tools/apply-visual-coherence.cjs --prepare`，经 Pink 导入后执行 `--apply`；常规构建不隐式调用。工具针对当前资源编写，保留已有数组索引、UUID、fileId 与事件。重复执行的资源一致性及真实播放检查见 `docs/coherence-verification.json`。

改前依据保存在 `output/playwright/material-coherence/before/`，新图与实机对照使用同一旧人物尺寸。正常/较小桌面、真实拖牌、三类背景引用、敌人切换与脚底阴影均纳入本轮验证；最终整体视觉认可单列。

新增原生 UI：SelectableCard 为 236×345 的完整卡面及状态区域；EntryTierPopup 使用 1440×900 设计坐标，四个 230×130 档位控件；BattleScreen 中体力徽标为 96×96。战斗手牌已从 156×242 精修为 174×258，与完整卡面分开维护。牌名/费用/效果优先，探索负重与完整关键词留在整卡；较小窗口的长说明仍支持长按阅读。

RoutePoint 图标为原生 Graphics 路径，细线与少量灰橄榄/淡棕/土黄色块，五类地点保留不同轮廓；不是新贴图或参考游戏图标。接触影作者工具按实际 target 引用复用现有节点，避免序列化重排后重复添加。新增 UI 绑定与截图见 deck-map-components.md、stamina-system.md 和 stamina-verification.json。

2026-11-15 手牌/结算精修：在 1024×768 实机中，当前六张默认牌的实际字号结合 Canvas 显示缩放换算，牌名约 16.36、费用 18.49、核心效果 14.93 CSS px；这是本次内容与窗口下的观测，不作为任意自定义长牌名的保证。手牌与结算布局的正常/较小窗口图已查看。护甲修复控件为 300×48，结算主操作为 370×56；现有 UUID、fileId、角色与动画保持，细节见 docs/hand-shelter-verification.json。

## 2026-11-16 主角攻击明细

资源为 `assets/resources/actors/sketch08/survivor-attack-detail-a.png` 与 `-b.png`，实际各 1448×1086，真透明背景，原 PNG 不重采样。`prepare-attack-detail.py` 只做只读像素分析和图集元数据编写，自动识别透明间隙避免裁掉刀尖；不能导入该脚本去执行旧全量素材生成流程。

原 640×256 逻辑画布映射到统一 1360×544 源画布，动作全段比例 0.47058823529411764；中立主体 493 像素映射为 232 逻辑单位。所有脚底为 -112，左脚锚点保持，演员的原生场景缩放不变。8 个时序帧中，07 是 00 中立姿势的图集别名，7 张不同绘制图；端点复用用于稳定回待机，不宣称增加绘制数量。

先执行 `python tools/prepare-attack-detail.py`，经 Pink 原生导入两份 plist 后执行 `node tools/connect-attack-detail.cjs`，读取实际分配的 SpriteFrame UUID 并更新现有攻击片段。普通构建不调用作者工具。旧全量作者工具已加活动资源保护，避免无意把清晰稿换回旧帧。片段、演员与既有元数据标识保留，测试与原生正常/半速检查见 docs/quality-fixes-verification.json。

## 2026-11-16 原生纸娃娃资源合同

PlayerActor.prefab 已接入 PaperDoll/Bones 与 PaperDoll/Slots，20 个骨骼/定位节点、18 个独立 Sprite 插槽，五组新的原生变换动画位于 assets/animations/paperdoll08/。现有根节点和场景缩放继续使用，地面锚点不变；腿部使用固定脚目标和二维 IK。

两张新透明部件图、真实帧矩形、来源与哈希位于 assets/resources/actors/paperdoll08/ 与 character-style-exploration/paperdoll08.prompt.json。新分层图是参考 08 绘制的部件，不声称像素级复用原人物；保留原 master 的字节。图集按实际导入的 SpriteFrame UUID 连接。关节的源延伸区域由原生帧矩形选择并用层级遮挡处理，不重采样 PNG。

idle 使用原生曲线插值并固定头脚；attack 保留 .56 秒和 .28 秒单次事件，半速只改变表现速度。普通构建不触发作者工具。旧序列帧评审场景继续作为历史对照，不能作为新骨架已被评审的证据。详见 paperdoll08.md 与 docs/module-refactor-verification.json；技术接入通过、最终视觉认可开放。

## 2026-11-16：当前 Cocos 原生 08 动作资源

当前三个主游戏演员使用 assets/resources/actors/native08/{survivor,wanderer,brute}-geometry.json 与 -skin.json，纹理仍为原 master08-thin.png。原生片段位于 assets/animations/native08/，每角色五个动作，共十五个。现有演员根 UUID、原画和场景缩放保持，旧资源留作历史参考。

Animation 驱动 NativeBones 的角度、位置和 approach 属性；NativeActorSkin 仅做原画部件到节点的绑定与 SDK 渲染桥接。躯干衣物保持一体，沿关节边界细分原几何并设置重叠，按骨骼和完整顶点属性共用顶点。当前顶点为 874/1119/1385，设定 4000 的固定 SDK 预算并在导出/测试时检查，避免启动时缓冲区超限。

主角、游荡者和重型怪攻击分别为 .72/.80/.94 秒，单次事件分别在 .34/.38/.46 秒。Cocos 三次曲线控制预备、前移、接触、收回；不把姿势键或播放采样数当成绘制帧数。具体维护命令、接入范围和证据见 character-style-exploration/cocos-native08-motion.md。普通构建不运行作者工具，完整行走与换装不在本轮范围内。

## 2026-11-17：人物骨架制作建议（草案）

- 项目：The end；日期：2026-11-17，Asia/Shanghai。
- 状态：技术与制作建议，待用户选择；尚未确认采购 Spine 或迁移现有演员。此前用户选择的 Cocos 原生 Animation 仍是当前运行方案。
- 依据：本次只读检查原画、当前 native08 三份 skin、NativeActorSkin.ts、ActorPresentation.ts、本机固定 SDK 的 Spine 模块配置及官方文档；没有重新播放并验收现有动作。
- 归档：viking://~/resources/projects/the-end/designs/production-asset-spec.md。

### 当前事实与建议方向

当前三个角色各有 10 个骨骼/控制节点。三份 native08 skin 的全部顶点均只有一个骨骼影响；腿、躯干与背包保持一体，属于二维刚性部件方案。NativeActorSkin 的代码能按权重累计变换，但现有资源没有多骨骼混合权重。其完整迈步与衣物弯曲能力受素材拆分及绑定结构限制；继续增加采样或关键帧不能补出被遮挡的图像。

推荐正式制作采用“二维分层骨骼、局部网格蒙皮、少量关键姿势替换”的组合。保持 08 的脸部、服装、配色、装备和游戏显示比例；原 master 保留，另建可编辑分层源稿。肩、肘、胯、膝和衣物背面的遮挡区域需要补画，并以原画核对身份；不能声称机械裁切能恢复未绘制部分。刀、靴子、头和背包等硬部件保持形状，袖口、披风与衣摆仅做局部柔性变形。

如用户接受付费动画工具，长期优先评估 Spine Professional，由其制作并通过 Cocos 的 sp.Skeleton 播放。其网格、权重和 IK 能覆盖建议制作范围；Essential 缺少该范围的关键功能。如果继续采用 Cocos 原生 Animation，可制作完整分层关节与原生曲线，但蒙皮编辑、约束和导出工具的维护成本需要计入开发。

本机 Pink/Cocos 4.0.0-beta.1 的 engine/cc.config.json（安装目录下 cocos-clipackagesengine/cc.config.json）定义 spine-3.8 与 spine-4.2，两套运行库也实际存在。该事实不等于项目已验证 Spine。若迁移，先选定并显式配置一种运行库，用对应编辑器主/次版本导出的样例完成导入和 web-desktop 构建播放检查，再锁定动画制作版本；不能直接按最新编辑器制作全部资源。

### 首套角色的制作与接入

1. 先做主角的前后侧上臂、前臂、手，前后侧大腿、小腿、脚，以及骨盆、胸腔、头、披风、背包、刀的分层源稿和遮挡补画；骨骼数量服从动作需要。
2. 躯干设置腰胯与胸腔控制；手足按需要使用两骨骼 IK，支撑脚稳定落地，武器设手部挂点与刀尖接触点。腿、骨盆、胸腔、肩和武器形成连续发力；衣物轻微跟随。转面、持刀角度及大幅度姿势用替换附件补足透视。
3. 首次样片只验证待机、一次完整攻击与受击；现有 prepare、death 的完整迁移随后单独验收，行走只在实际玩法需要时制作。正常速度、半速与原画静止对照同时检查，再扩展两个怪物。
4. 通过现有 ActorPresentation 表现入口接入，规则仍归 GameSession。接触事件转发给既有命中流程且保证单次执行；覆盖动作中断、暂停恢复、死亡末姿势、回位及减少动态效果。使用 Spine 时先以 REALTIME 验证事件与混合，再根据实测决定缓存。
5. 新增资源经 Pink SDK 导入并使用实际 UUID；保留既有引用关系。交付含可编辑分层源稿、骨骼动画工程、导出骨骼数据/图集/纹理，以及主游戏真实出牌的正常与半速录像。技术检查、执行者视觉观察和用户最终认可分别记录。

### 官方参考（2026-11-17 查询）

- Spine 功能与许可版本：https://esotericsoftware.com/spine-purchase
- 编辑器与运行库版本匹配：https://esotericsoftware.com/spine-versioning
- Cocos Spine Skeleton、实时模式及缓存限制：https://docs.cocos.com/creator/3.8/manual/zh/editor/components/spine.html
- Cocos 骨骼资源导入格式：https://docs.cocos.com/creator/3.8/manual/en/asset/spine.html

## 2026-11-17：Spine 08 动作交付

项目 The end；状态：本地 MCP 制作和原生接入已实施，替代前述 native08 活跃动作。版本固定为本机编辑器及导出 3.8.75、当前 Pink/Cocos 4.0.0-beta.1 的 Spine 3.8 运行库。

- 编辑源为 art-source/spine08/{survivor,wanderer,brute}.spine 及同名 .authoring.json；运行资源位于 assets/resources/actors/spine08/，含三份 JSON/atlas/contract、一份原画相同字节副本、三份透明死亡身体附件和 SDK 分配的 .meta。既有演员 Prefab 根 UUID/fileId、原视觉比例与原素材保持。
- 每角色 28 根骨骼/控制、五动作；3 秒待机循环，攻击接触为 0.40/0.45/0.54 秒，结束为 0.84/0.94/1.10 秒。头和靴子刚性绑定，身体局部权重混合、双脚 IK；武器/手部接触点进入原表现命令链且只触发一次。
- 死亡采用骨骼倒下加侧卧身体附件，原头/兜帽/铁盔网格复用。身体图由内置 image_gen 参考原 08 生成，源与运行 PNG 保持相同字节；透明边界、原始尺寸和哈希见 tools/spine/corpse-regions.json，提示词来源见 character-style-exploration/spine08-corpse-prompts.json。
- 显式制作入口 npm run author:spine -- --mcp <本地MCP目录> --spine <Spine.com>。MCP 经 stdio 写五动作、导入新临时工程、导出并验证；3.8 曲线序列化由适配器转换。先用 Pink SDK 导入资源分配元数据，再执行 npm run connect:spine。普通构建不运行作者工具。
- 三角色正常/半速、暂停恢复、中断、死亡保持、减少动态效果和主游戏真实输入均有本轮证据。web-desktop 构建与微信小游戏测试编译通过；微信真机、性能和发布不属于已通过结论。详情与未验证边界为 docs/spine08-verification.json。

## 2026-11-18：独立拆解与绑定返工

项目 The end。当前活跃源为 art-source/spine08/{actor}-parts.spine、同名 .authoring.json 和 parts/{actor}/ 下各部位独立 PNG、parts.json。主角 19 张/27 骨骼，游荡者 16 张/26 骨骼，重型怪 18 张/27 骨骼；Root/Approach/IK 为控制。图片与骨骼明确对应，取消整图 Artwork 网格及整体 Corpse 末姿势。普通构建不生成素材，手调后不能用作者命令覆盖动画。

真实 alpha 经渲染纹理导出与 53 文件审计，Windows 发布为原子替换；唯一图片加载 URL 与临时骨架 UUID 防止缓存串图。原画/既有 UUID、Prefab 身份与比例保持。原文件及用户编辑备份保持。作者步骤、源图与提示词见 character-style-exploration/spine08-motion.md、spine08-parts-prompts.json；记录复用 docs/spine08-verification.json。
