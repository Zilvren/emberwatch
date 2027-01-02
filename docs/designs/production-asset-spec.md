# The end 素材生产与原生接入规格

2027-01-03 · 现行制作与交付。画风和功能语义见[美术规范](art-bible.md)，验收与试配见[验收手册](art-validation.md)，旧版资源参数及导入记录见[历史技术附录](art-decision-log.md#assets-history)。所有路径以项目根目录为准，链接可直接查看对应的配置或实现。

## 资源目录与评审输出

- `assets/` 保存游戏实际使用的原生素材与导入配置，`art-source/` 保存正式素材生产源文件，`docs/` 保存设计文档、正式定标图和可复用的评审源代码。
- 临时出图、候选稿、对比图、截图、演示视频统一进入 `output/`。已有评审档案按原相对目录结构迁至 `output/designs/ui/`，其他旧评审媒体使用 `output/designs/` 或 `output/art-source/`。本地打开评审页前可运行 `node tools/stage-art-review.cjs`；既有 UI 评审脚本直接执行时会自动切换至该输出树。
- OpenViking 中已有评审资料的 URI 保留原地址。版本库只跟踪正式资料与源代码，需找回本地旧评审媒体时使用对应 OpenViking 档案。

## 2027-01-02 · 旅行背包（仰倒）高清导出

- The End 正式搜刮场景，规格已确认，观感待验收。用 `node tools/author-scavenge.cjs closed opened pack` 从 `art-source/ashen-labyrinth/scavenge/backpack/` 的分层原图和动作重新绘制，保留三个运行资源的 UUID。普通构建不生成素材。
- [RewardArt.ts](../../assets/game/presentation/effects/RewardArt.ts) 的 `pack.raster` 是像素规格。闭合、打开和开包的 24 帧均按 1000 × 800 渲染，逻辑画幅保留 1600 × 1280，动作仍为 0.75 秒。仅动画收去左右各 48、上下各 64 像素透明边，每格 904 × 672，4 列 6 行，图集 3616 × 4032。
- `RewardSprites.ts` 切片时恢复原始画幅，`ScavengeScene.ts` 保持中心对齐，`tools/card-editor/victory-preview.js` 按相同比例预览。换姿态后重新检查全部帧的透明边，以及开头和结尾与静态图的对齐，见 `tests/victory-rewards.test.cjs`。

## 2027-01-03 · 三选一奖励光效混合渲染

- The End 战斗和搜刮共用，用户确认 2K 试配方案。`node tools/author-scavenge.cjs halos` 从 `art-source/ashen-labyrinth/scavenge/` 的定稿导出三张独立底光，保留透明边、居中、线性过滤，不进动态图集。普通构建不运行导出工具。
- [RewardArt.ts](../../assets/game/presentation/effects/RewardArt.ts) 约定原有逻辑尺寸与播放时钟。月潮底光和细节均为 288 × 404，右侧向上、左侧旋转 180° 复用。碎金隐纹底光 336 × 464，绯光开幕底光 408 × 456，二者细节均为 816 × 912。白卡不挂品质光，闪卡仍用原有转动和闪面。
- [RewardGlow.ts](../../assets/game/presentation/effects/RewardGlow.ts) 与 `tools/card-editor/victory-preview.js` 共用动态绘制。`RewardSprites.ts` 按奖励会话和品质共享，跨到下一采样帧才更新；底光或动态纹理异常时按品质回退旧图集。`RewardLight.ts` 让底光和细节跟随牌面。评审用 `node docs/designs/ui/reward-light-2k/capture.cjs --verify`，同帧对照输出至 `output/designs/ui/reward-light-2k/`，不替换游戏插画。

## 2026-12-25 · 运行资源和描述文件

- [卡图与分隔纹](../../assets/config/catalogs/card-atlases.json) 按卡牌编号分配格位，烘焙使用目标尺寸，运行时按实际导入尺寸切片。已有低分辨率图集可继续使用。改动后运行 `node tools/check-card-illustrations.cjs` 和 `npm run check:assets`。
- [过肩战斗图集](../../assets/config/catalogs/actor-atlases.json) 登记怪物裁切矩形，场内站位沿用独立构图表。地图雾丝与旧地图共用 `artwork.json` 中的 `mapIcons.fogWisp`。
- 08 角色与旧卡图集位于 `assets/compatibility/`，保留原有 UUID。场景和动画引用的内容仍参与构建。新资源按原生绑定与动态加载的实际需要放置。

## 修改前先定位来源

| 工作 | 改动入口 | 核对位置 |
| --- | --- | --- |
| 营地与入口 | [营地 Prefab](../../assets/prefabs/screens/GateCampScreen.prefab)、[日间](../../assets/ashen-labyrinth/interface/camp-arches-day.png)与[夜间](../../assets/ashen-labyrinth/interface/camp-arches-night.png)图 | [展示数据](../../assets/config/presentation/camp-presentation.json)记录默认光照、画幅安全区、物件和字标坐标。GateCampLayout 与 CampFraming 共同适配画幅，campLight=night 可核对夜景。窄窗仍用原方图与竖图 |
| 职业画册与出发准备 | [画册 Prefab](../../assets/prefabs/screens/CampClassScreen.prefab) 与 [入场弹层](../../assets/prefabs/ui/EntryTierPopup.prefab) | `camp-presentation.json` 的 `magician.figure` 和 `background` 指向 `assets/ashen-labyrinth/interface/` 下的 `魔术师-藏筹.png`（1024 × 1536，透明）和 `散局后的牌室.png`（1774 × 887）。保留完整画布，`trimType = none`。`CampClassSelection.ts` 从原立绘 (266, 20) 截取 492 × 492 头像，以 y = 1496 对齐前脚和阴影，按画幅裁切背景。`EntrySelection.ts` 向 `DepartureFolio.ts` 传递预选职业，复用原生按钮，魔术师局部压暗桌面。换引用时执行 `node tools/author-gate-camp.cjs camp-class`，常规构建不执行该工具 |
| 地表光照与白模 | [受光设置](../../assets/config/presentation/shoulder-lighting.json)、[白模材质](../../assets/resources/art/shoulder/surface-light.effect) | [ShoulderLighting](../../assets/game/presentation/actors/ShoulderLighting.ts) 负责战士和敌人的白模受光及接触投影。地表战场沿用场景原画光影，墙纹和火盆材质仅用于 EF3 对照 |
| 魔术师战斗受光 | [人物原图](../../assets/resources/art/shoulder/hero.png)、[人物材质](../../assets/resources/art/shoulder/portrait-light.effect) | `ShoulderBattle.ts` 从实际背景帧取得战场名，`WhiteboxActor.ts` 只为彩色人物调用 `ShoulderLighting.applyPortrait`。一张 1024 × 1536 透明图，按 `shoulder-lighting.magician.scenes` 选光。每个舞台复用一个人物材质，`frameRect` 限定纹理采样，`cutRect` 定位未裁原稿。保留 Alpha，使用未旋转的帧。全零、地下、未匹配场景、旋转帧或人物材质缺失时显示原色。新增地表战场时同步补齐预设 |
| 站位与触点 | [站位数据](../../assets/config/presentation/shoulder-composition.json)、[窗口适配](../../assets/game/presentation/ui/BattleWindowLayout.ts) | [ShoulderComposition](../../assets/game/presentation/actors/ShoulderComposition.ts) 计算身体、意图、血条、目标框，[TideBattleLayout](../../assets/game/presentation/ui/TideBattleLayout.ts) 使用锚点。贴图缩小时独立核对选敌范围 |
| 战斗 UI | [04A 切片表](../../assets/config/presentation/battle-hud.json)、[图集](../../assets/resources/art/battle-hud.png) | [BattleHudArt](../../assets/game/presentation/ui/BattleHudArt.ts) 按密度切片，[UIProgress](../../assets/game/presentation/ui/UIProgress.ts) 处理动态填充。底板、血量与数字分离 |
| 物品、卡面和文字 | [主题](../../assets/config/presentation/theme.json)、[卡牌 Prefab](../../assets/prefabs/cards/HandCard.prefab) | [CardPresentation](../../assets/game/presentation/cards/CardPresentation.ts)、[物资牌](../../assets/game/presentation/cards/SupplyCardFace.ts)、[卡牌组件记录](ui/card-component.md) |
| 牌内画与职业分隔 | [基础牌内容](../../assets/config/gameplay/four-suit-cards.json)、[全 76 张插画总表](card-illustration-plan.md)、[高清原画源](../../art-source/ashen-labyrinth/suit-paintings/)、[插画图集](../../assets/resources/art/suit-paintings/)、[分隔图集](../../assets/resources/art/hand-dividers.png) | [SuitArt](../../assets/game/presentation/cards/SuitArt.ts) 按基础编号取画，[离线烘焙脚本](../../tools/author-suit-paintings.py) 分离原画与运行时图集 |
| 手牌、遗物与声音 | [动作配置](../../assets/config/presentation/motion.json)、[固有遗物贴图配置](../../assets/config/presentation/starting-relic-art.json)、[声音配置](../../assets/config/presentation/sound.json) | [HandPresentation](../../assets/game/presentation/cards/HandPresentation.ts)、[StartingRelicArt](../../assets/game/presentation/ui/StartingRelicArt.ts)、[BattleRelicBar](../../assets/game/presentation/ui/BattleRelicBar.ts) |

## 卡牌的分层交付

<a id="obelisk-card-back"></a>
### 通用卡背 · 双头方尖碑

- [卡背母版](../../art-source/ashen-labyrinth/interface/obelisk-card-back.json)保存 A 的轮廓、纸色和印色。[完整卡背](../../assets/ashen-labyrinth/interface/card-back.png)保留原 UUID，继续用于牌堆的后两层。
- [牌堆图标母版](../../art-source/ashen-labyrinth/interface/pile-swords.svg)使用两个等大的正方形。完整剑和断剑复用同一把剑的剑身与剑柄。左格导出[抽牌直剑](../../assets/ashen-labyrinth/interface/draw-sword.png)，右格导出[弃牌断剑](../../assets/ashen-labyrinth/interface/discard-broken-sword.png)。导出保留透明边距，原生导入关闭裁边，开启线性多级纹理过滤。持柄段、脱落的剑尖和上方两粒碎片由 `broken-hilt`、`detached-tip`、`chips` 分组控制。调整构图时，两个断段共用同一组横纵比例，保持剑脊与握柄共线。
- [青石底纹母版](../../art-source/ashen-labyrinth/interface/pile-bluestone.svg)覆盖从图案到数字的整块牌面，导出一张[共用底纹](../../assets/ashen-labyrinth/interface/pile-bluestone.png)。上部保留弧形色块，数字下方降低对比度。底纹与透明剑形分层，空堆时分别着色。
- [BattleScreen](../../assets/prefabs/screens/BattleScreen.prefab)通过 `pilePaper` 引用共用底纹，两个入口各自绑定剑形。[BattleControls](../../assets/game/presentation/ui/BattleControls.ts)在计数线上方等比排入，保留原卡框和计数。重建预制体时由 `tools/battle-hud-art.cjs` 保持引用。内容工坊通过 `tools/card-editor-server.cjs` 直接提供同一套 PNG，2026-12-27 营火撤离入口已撤下。`tools/author-rest-site.cjs` 与 `RestScreen.prefab` 提供恢复、升级卡牌和整理背包，休整后启用继续探索，不再引用 `draw-gate.png`。
- 用 `node tools/author-card-back.cjs` 离线生成整卡、青石底纹与两枚图标，追加 `--check` 只核对输出。普通构建直接打包资源。导出 Web 后运行 `node tools/qa/battle-piles.cjs` 核对真实贴图、牌堆计数、空堆状态、点击和工坊资源。

<a id="stamina-seal"></a>
<a id="turn-arc"></a>
### 结束回合 · 弧形金托

- [无字母版](../../art-source/ashen-labyrinth/interface/end-turn.png)只保存选中的 02。运行 `node tools/author-battle-hud.cjs --turn-only`，按 [战斗界面图集配置](../../assets/config/presentation/battle-hud.json) 的 `frames.turn` 局部打包。坐标和尺寸乘以 `density` 后才是实际贴图像素。工坊的「资源 → 战斗界面」与游戏共用同一张图集。
- [BattleScreen](../../assets/prefabs/screens/BattleScreen.prefab) 保持原生按钮和居中标签。金托、投影和悬停亮面共用切片。高光层随按钮表面移动，不接收点击。[BattleControls](../../assets/game/presentation/ui/BattleControls.ts) 读取 `theme.layers.EndTurn`，配色可在工坊「界面主题 → 组件颜色 → 结束回合按钮」中调整。按压位移沿用原生按钮主题。
- [GameRenderer](../../assets/game/presentation/GameRenderer.ts) 只使用 `texts.groups.GameRenderer.endTurn`，按原有锁定条件控制可用性。按键与点击仍交由 `end-turn` 处理。重建预制体用 `tools/battle-hud-art.cjs` 的 `endTurnButton`。见[实机记录](art-validation.md#turn-arc)。

### 血条受击 · 冲击与残影 C

2026-12-27 · The end · 当前选用，已接入。命中时间跟随角色回调，逐击后的生命与防护来自战斗事件。普通战斗中不因播放残影锁住新出牌。连续出牌时收完上一次未播的命中，退出战斗时清除尚未播放的队列与残影。回合结算、伤害公式和存档不依赖动效时长。

- `assets/config/presentation/motion.json` 的 `vitals` 管理间隔、整组时长上限、亮色、残影、位移与碎盾节奏。`theme.json` 的 `BattleControls` 管理颜色。
- `VitalTimeline.ts` 负责按接收者排定命中、计算残影和碎片位置。`VitalImpact.ts` 在 C2 挂点上绘制。`BattleVitals.ts` 同步读数，`GameDirector.ts` 把结算事件交给表现层。
- 执行 `node tools/qa/vital-motion.cjs` 验证实际指向、受击、连击、群攻、击杀和减少动态。录像与复核见[实机记录](art-validation.md#vital-motion)。

### 战斗生命条与状态 · C2

2026-12-27 · The end · 当前采用，已接入。矢量源在 `docs/designs/ui/battle-vitals/paint.js` 的 `productionFrames()`。执行 `node tools/author-battle-hud.cjs --vitals-only` 重新烘焙生命与状态切片。保留 `assets/resources/art/battle-hud.png` 的尺寸、原生引用和其他已选控件的像素。普通构建不调用制图脚本。

- `assets/config/presentation/battle-hud.json` 管理切片和布局。`BattleHudArt.ts` 按密度取图，`UIProgress.ts` 水平裁切红色填充。小屏适配基于显示高度，切换渲染档位不改变控件大小。
- `BattleVitalModel.ts` 只读战斗状态。`BattleVitals.ts` 复用场景生命锚点，绘制数值、护盾和有效状态。文案取自 `texts.groups.BattleVitals`。状态效果和存档均不依赖表现层。
- 验证时运行 `node tools/qa/battle-vitals.cjs`，检查满血、残血、护盾、双目标、提示开合和状态到期。见[实机记录](art-validation.md#battle-vitals-c2)。

### 体力与牌角费用

- [青蓝圆槽](../../assets/ashen-labyrinth/interface/stamina-seal.png)独立成图。保留现有 `stamina-seal` UUID，使用第一格原分辨率与透明边距，不裁切，不合图。数字由引擎绘制。原图集其余画面仅供选稿追溯。
- [战斗预制体](../../assets/prefabs/screens/BattleScreen.prefab)中，`StaminaSeal` 作暗底，`StaminaFill` 从底向上显示同一贴图，`StaminaValue` 显示当前点数。[BattleControls](../../assets/game/presentation/ui/BattleControls.ts)按当前值与本回合上限计算比例。超过上限时水位封顶，点数照实显示。重建用 `tools/battle-hud-art.cjs`。
- [卡牌表现](../../assets/game/presentation/cards/CardPresentation.ts)通过手牌、奖励、选牌共用的 `costSeal` 读取同图。费用数字随牌值更新，圆槽底色表示可用状态。两套模板的 `costSealWidth` 和 `costSealOffsetY` 由 [主题](../../assets/config/presentation/theme.json)管理，内容工坊的模板预览读相同贴图和参数。调整费用徽章不移动帘布与重量铜环。
- 导出后执行 `node docs/designs/ui/battle-hud/energy/capture.cjs` 检查 [各档水位与回合恢复](art-validation.md#stamina-seal)。脚本只观察原生游戏读数，截图及对照图输出到 `output/designs/ui/battle-hud/energy/selected/`。

### 卡牌正面

1. **模板**。以 [定稿手牌](ui/hand-template-final.png) 检查轮廓及信息分区。标准母版 224 × 340 设计单位，位置、大小与材质以主题的 `layout`、`curtains` 及原生绑定为准。牌名、费用、类型、正文、物资重量与提示保持可编辑，按高清文字方案检查小字号和缩放。[CardFaceAssets](../../assets/game/presentation/cards/CardFaceAssets.ts) 对独立的卡面 Label 保留两倍文字密度，在支持非二次幂多级纹理的渲染设备上启用线性 Mipmap 过滤。纤细的类型和正文使用同色亚像素笔画补偿，保持原字号和挂点。WebGL 1 保留线性采样，手牌运动不触发额外文字重绘。
2. **帘布**。保留[稀有度图集](../../assets/ashen-labyrinth/interface/card-rarity.png)的透明边距和挂点，使用 [CurtainVisual](../../assets/game/presentation/cards/CurtainVisual.ts) 与现有主题配置校准。四种帘形各验三档品级。定稿后收短的比例已经体现在布局中，出图不再缩一次。
3. **职业分隔**。2026-12-29 选用浅金与展开 02 中亮。2026-12-30 合并后的分隔图集共 12 格。0 至 9 为魔术师常态和就绪分隔，10 为物资贯通线，11 为战士空拱线。战士的「百兵之心」单独叠放。手动运行 `node tools/author-magician-readout.cjs`。遗物与有花色手牌从 `StartingRelicArt.ts` 获取同一 SpriteFrame，来源为 `art/starting-die-relic`。手牌分隔层仅叠加铜线、阴影和就绪刻印，保留独立问号与物资贯通线。战斗图集前 24 格依次为空心、实心、发光、合拢侧面未亮、侧面已亮、四花齐亮。筹码和赌单沿用原序，其后八格用于单独点亮正面。展开补光的两组平面帧各 12 格，按空心、实心、发光排列，花色顺序为黑桃、方片、梅花、红桃。索引和补光过渡使用 `MagicianReadoutModel.ts`。玩法通过 `suit-rolled` 事件提供实际结果，`MagicianReadout.ts` 控制交互、发光与时序，`BattleDiePose.ts` 负责折叠链和原地抛骰。

**四花齐亮 01 柔亮。** `node tools/author-magician-readout.cjs --full-glow-only` 可单独生成 `art/four-suit-glow.png`。首行是合拢时的四个正面，后三行依次配合原色、微亮和 02 中亮的平面。刻印由 `studio.js` 原有暖白发光通道生成，骰身使用 `die-alloy.js` 的整骰光照。发光图层预留透明边，不能扩大控制的点击区。

**《The end》魔术师亏损筹码 · 2027-01-01 · 已接入。** 矢量源为 `docs/designs/ui/magician-readout/status-badges.js` 的 `lossBadgeArt(2)`。使用 `node tools/author-magician-readout.cjs --loss-only` 仅写入 `assets/resources/art/magician-readout.png` 的 88 号格。图集 1728 × 1920，9 列，每格 192 × 192，从 0 编号，左上角像素坐标为 (1344, 1728)。沿用现有原生贴图和元数据。运行时切片见 `assets/game/presentation/ui/MagicianReadoutModel.ts`，工坊预览见 `tools/card-editor/resources.js`。普通构建不重新生成图集。

**魔术师临时花色牌 · 2026-12-29。** B「翻卷纸片」的透明原画为 `art-source/ashen-labyrinth/interface/suit-choice-paper.png`。四个象限依次为黑桃、方片、梅花、红桃。用 `node tools/author-suit-picker.cjs` 单独生成 `assets/resources/art/suit-selection.png`。`docs/designs/ui/suit-picker/print-sprite.js` 按纸片实际轮廓对齐，`hand-ink.js` 保留绸纹底，`ink.js` 提供选牌控件。每种花色只存一幅插画，选中状态由抬牌、层级和筹码表现。图集保留完整尺寸，关闭自动裁边和二次打包。切片在 `battle-hud.json` 的 `magician.picker` 中登记，由 `MagicianArt.ts` 载入。卡框、牌纸、中央骰和字形复用手牌预制体。普通构建不生成美术资源。
4. **插画**。按[制作表](card-illustration-plan.md)基础编号交付无框正方形 PNG。源文件在 `art-source/ashen-labyrinth/suit-paintings/<正式卡名>.png`，通过 `approved.json` 关联卡牌编号，候选稿留在评审目录。插画内不烘焙费用、帘布、骰面与牌面文字。基础牌与升级、花色变体复用同一帧。核对战斗、奖励、背包与营火。详见[验收记录](art-validation.md#cards)。

**2026-12-30 · 百兵之心与打击已接入。** [原画来源](../../art-source/ashen-labyrinth/card-art-provenance.json)。在项目根目录运行 `node docs/designs/ui/hand-hd/d4/solid/bake-relic.cjs --warrior`，从 `art-source/ashen-labyrinth/interface/百兵之心.png` 生成 256 × 256 透明图标。`starting-relic-art.arsenal_heart.resource` 供选角、整备、战斗和工坊共用，卡面尺寸由 `theme.warriorLayout.gemSize` 设置。改拱线时运行同目录 `bake.cjs`。B1「打击」改稿更新 `approved.json` 后运行 `python tools/author-suit-paintings.py foundation`；所有插画图集固定格位，关闭自动裁切。常规构建不做上述烘焙。

## 高原遗物与宝箱 · 2026-12-27

**The end · 已接入，原生资源由同一份图集配置驱动。** 生产母版及提示保存在 `art-source/ashen-labyrinth/遗物宝箱/`。九件遗物的母版为 1254 × 1254 透明 PNG。保留原生 `assets/ashen-labyrinth/interface/relic-objects.png` 与同名 `.plist` 的既有标识，按实际轮廓设置九块正方形裁区。商店、仓库、三选一和战斗栏均读取 `assets/config/presentation/artwork.json` 的 `relicFrames`。编辑器解析同一份 plist，修改时须复核原生导入结果。

`assets/resources/art/遗物宝箱.png` 为 776 × 388 透明 PNG，闭箱与开箱分别对应 `assets/config/presentation/terrace.json` 下 `relicSheet.frames.relicChest` 和 `openedChest`。使用原始像素坐标、关闭自动裁切和动态合图，开启线性缩小采样。该图独立于地图导航和地标图集。地标尺寸由 `landmarks.size.relicChest` 决定。资源检查入口为 `tools/check-dynamic-assets.cjs` 和 `tools/qa/relic-chest.cjs`。

## 地图与战斗背景

- [RouteMap](../../assets/game/presentation/map/RouteMap.ts) 分派地图。2027-01-01 起，星辉高台探索与战斗只读地图在横屏、窄窗及竖屏均使用 M3，镜头按窗口比例取景。ParchmentOnionMap 负责相机、动作与模式切换，ExtractionMapViewModel 提供位置与可用动作。
- [terrace.json](../../assets/config/presentation/terrace.json) 配置底图、图集、短划虚线、雾色与地标显示参数。TerraceLayout 计算分区，TerraceBoard 根据揭示状态绘制雾、连线和地标。地图与图例共用 TerraceArt 的图块和可达提示。保留 [M3](../../assets/resources/art/onion-map/terrace-m3.jpg) 的原始无路线底图，底图和交互跟随同一相机。
- 星辉高台 04 轮廓、A 栗棕版的[绘制母版](../../art-source/ashen-labyrinth/route-map/terrace-landmarks.png)与[切片坐标](../../art-source/ashen-labyrinth/route-map/terrace-landmarks.json)按节点类型对应。`monster` 取母版第一排第二格，保持原比例，剑尖两侧草叶随剑一起裁入。显示高度由 `terrace.json` 的 `landmarks.size.monster` 控制。定位按钮单独读取同目录的 `terrace-locator.png`。修改源图、切片、图集顺序或覆盖比例后运行 `node tools/author-terrace-icons.cjs`，生成[游戏图集](../../assets/resources/art/onion-map/terrace-icons.png)。透明留边与显示尺寸分开管理，按 `terrace.json` 的 `glyphs` 顺序读取 24 枚图标。最后一格 `gateHigh` 在普通锁上绘制暗红布带。普通剑通过 `terrace-interface.js` 的 `fieldSword` 沿握柄轴线生成对称刃面，原握柄、护手与草叶来自母稿。A 版操作栏、图例和加减号另排在同一张 784 × 2008 图集下方。离线源见 `art-source/ashen-labyrinth/route-map/terrace-interface.js`，矩形统一读取 `TerraceLayout.ts` 的 `terraceControlCuts`。地图和战斗通过 `StoneRail.ts` 复用一份青石贴图，透明度分别读取各自的配置。普通构建直接使用游戏图集。
- 2027-01-02 · 折角图鉴采用同目录的 `terrace-field-guide.png`。按项目索引页、卷轴和背包用 imagegen 绘制空白底图，运行时由 `TerraceControls.ts` 排列文字和小图标。九宫格保护皮扣和山景。纸面亮度、地面映光、悬停倍率、旗布振幅、行进与开锁时长、退雾时长共用 `terrace.interface`。工坊「素材 · 地图界面」与全部配置使用 `tools/card-editor/terrain-motion.mjs` 的范围和步长。
- 地图操作图标（2027-01-02 已接入）。全图和战斗地图通过 `tools/navigation-art.cjs` 读取同一张 `interface/navigation/parchment-map.png`。A 版图例源为 `art-source/ashen-labyrinth/route-map/terrace-legend.png`，由 imagegen 按项目导航原图绘制，等比裁入 210 × 210 透明画布。两枚图标在 `terrace-icons.png` 中各占 192 × 192 有效像素，居中显示。更新战斗导航后同步执行 `node tools/author-terrace-icons.cjs --navigation-only`。
- [M3 无损母图](../../art-source/ashen-labyrinth/route-map/terrace-m3-4k.png)由九幅重叠区域补画后拼合，以原图校准整体明暗和色调。[默认资源](../../assets/resources/art/onion-map/terrace-m3-4k.jpg)为 3840 × 2160、JPEG 质量 94、4:4:4，关闭裁切和合图，启用线性多级纹理过滤。[TerraceArt](../../assets/game/presentation/map/TerraceArt.ts)按设备纹理上限选择资源，尺寸不足或加载失败时用原版 1344 × 756。替换时同步维护配置中的底图宽度和导入尺寸。
- [地形材质](../../assets/resources/art/onion-map/terrace-detail.effect)按实际像素放大比调节 Catmull-Rom 插值与受限的亮度细节增强，仅作用于地图底图。构图、坐标、最大倍率不随源图分辨率变化。见[同位置实机对照](ui/terrace-4k/index.html)。
- **2027-01-01 · 星辉高台环境动效已接入。** `TerraceBoard.ts` 在地形与探索迷雾之间挂接 `TerraceForest.ts`。`TerraceCanopy.ts` 提供 3840 × 2160 坐标、分带、切片与支点，工坊从同一模块生成静态预览。`BranchWind.ts` 与林间空地战斗共用风速和阵风参数。固定主干与投影，树冠绕树心旋转，侧枝独立挂接。地图重绘复用树林节点。`terrace-detail.effect` 仅处理原有地形采样、草地、水、岸雾与流萤。`terrace.json` 的 `forest` 控制图集与各层显隐，`ambience.trees` 控制摆幅。减少动态效果或速度为零时保留静态树木。
- 原始合成画和透明分件保留在 `art-source/ashen-labyrinth/route-map/`。`node tools/pack-terrace-forest.cjs` 单独生成 3840 × 2160 地形、1344 × 756 回退图与 1792 × 1920 原生林木图集。`星辉高台-林区.json` 记录五块林下地形的位置。每块按原画坐标连续绘制，沿岩台、坡肩及岸边合入底画。打包时先检查尺寸和宽高比，再用林下月光图校正大范围明暗。旧版裁切草纹和镜像拼接已移除，避免移植其他坡面的暗沟。重新打包后检查地形交界、树脚、湖岸和石阶。地图与工坊共用这两张地形输出，回归入口为 `node tools/qa/terrace-motion.cjs`。
- [ExpeditionArt](../../assets/game/presentation/ExpeditionArt.ts) 预载九张地表图和地下石廊。[ShoulderBattle](../../assets/game/presentation/actors/ShoulderBattle.ts) 与 [RewardScreenPresenter](../../assets/game/presentation/cards/RewardScreenPresenter.ts) 共用 [IllustrationCatalog](../../assets/game/presentation/IllustrationCatalog.ts) 的取景结果。新增战场以场景名命名，原图位于 `assets/resources/art/shoulder/`，1672 × 941 PNG、原宽高比、关闭裁切与合图。历史建筑试配从 [EF3 留档](ui/battle-slate-fusion/room-EF3.png) 读取。
- [terrace.json](../../assets/config/presentation/terrace.json) 的 `battlefields.regions` 按顺序匹配，优先区分台顶与环台、石滩与草岸、峡口与断崖。地图 `radii` 将已存节点坐标转换为底图左上角起算的百分比。未命中时选林间空地，非地表层选石廊。第一层普通战斗、精英和首领奖励用战场名，三个旧资源键查 `battlefields.titles`，非战斗地点和地下仍用原房间标题。
- 地表动效按 [battle-breeze.json](../../assets/config/presentation/battle-breeze.json) 的场景键与静态取景对应。六张新增背景直接复用原画帧，草穗、松梢、蕨叶与花枝使用 `assets/resources/art/battle-breeze/` 的独立植物图集。`sheets` 以图集路径索引切片，依次为左上角、宽高和局部支点。`branches` 记录场景内挂点、带方向的宽度、初始角、相位、响应强度与可选透明度 `opacity`。调整湖岸切片时单独运行 `node tools/pack-lake-sprigs.cjs`，源图和轮廓位于 `art-source/ashen-labyrinth/lake-sprigs/`，普通构建直接使用已打包资源。
- [BattleBreeze](../../assets/game/presentation/effects/BattleBreeze.ts) 按需加载一个地点的资源。战斗与相同地点的奖励界面复用同一组图层。换地点或离开时释放场景，开启减少动态效果、资源加载中或加载失败时显示原静态图。地下和旧版规则不启用。主游戏不引用评审脚本或 `output/` 下的临时文件。
- 战斗和奖励共用 `battlefieldCrop` 的相机取景。 [ExpeditionArt](../../assets/game/presentation/ExpeditionArt.ts) 按已保存的地图节点确定静态图，动效用已绑定的图帧反查同一场景键。存档不保存动效或时间。首次加载显示静态图，同一场景内切到奖励页保留图层和时间，系统减少动态效果暂停计时并释放动效，恢复时从暂停处继续。载入、初始化、挂载或绘制失败时撤销动态层，本次访问不逐帧重试。
- 各地形在 `battle-breeze.json` 中独立定义 `windSpeed` 和 `mistSpeed`（时间倍率），`gustPeriod`、`gustDuration`、`gustTravel`（风动时间尺度，单位秒），`gust`（风力）、`sway`（枝叶摆幅）、`light`（地面受光）、`mist`（雾浓度）、`beds`（草丛范围）与 `branches`（挂点、朝向、各自的响应幅度）。湖面反光和天光分别由 `terrain.water`、`terrain.clouds` 控制。林间场景不依赖湖面参数。原三景沿用原参数。新增六景的 `sky`、`valley`、`sheen` 均使用原画像素坐标表示椭圆中心与半径，`pool` 为水面内侧的左、上、右、下边界。云、雾、反光仅调整局部受光。原画不做整屏扭曲。

## 营地月轮与前景物件

- [GateCampScreen](../../assets/prefabs/screens/GateCampScreen.prefab) 直接绑定 `assets/ashen-labyrinth/interface/` 的 camp-arches-day、camp-arches-night 两张底图及 camp-travel-gear、camp-relic-balance 两张透明图集。昼夜沿用同一套交互区域。物件的裁切矩形、图集内支点、场景坐标、显示尺寸、阴影与弹性参数由 [camp-presentation.json](../../assets/config/presentation/camp-presentation.json) 管理。底图按统一的 1671 × 941 设计坐标放置。
- [CampInstruments](../../assets/game/presentation/effects/CampInstruments.ts) 在环境与文字之间绘制物件。羽毛笔绕笔尖偏转，天平两盘围绕各自的挂钩作阻尼摆动，锁芯和月轮通过圆形遮罩独立旋转。CampAtmosphere 读取现有按钮状态，GateCampLayout 协调挂点和文字。减少动态效果时物件仍可见，停用摆动、翻页和转轴运动，保留静态亮度反馈。
- 如需重建预制体，仅执行 `node tools/author-gate-camp.cjs camp`。普通游戏构建不运行该工具，A、C 与旧稿不作为游戏运行资源。

## 原生导入与交付

- 2027-01-02 用户确认，The end 的内部渲染分辨率跟随设置，取代 2026-12-23 的桌面双倍超采样方案。[DisplayResolution](../../assets/game/presentation/platform/DisplayResolution.ts) 按固定档位的像素尺寸渲染，例如选择 1920 × 1080 时内部画布即为 1920 × 1080。设置仅保留十个固定档。首次启动、旧自动档和无效值使用默认的 1920 × 1080。调整浏览器窗口只改变显示尺寸和留边。只有超过设备纹理尺寸上限时才等比缩小。[WebViewport](../../assets/game/presentation/platform/WebViewport.ts) 保留等比居中、原界面设计坐标和输入映射。牌面文字的独立双倍精度、纹理滤波和抗锯齿设置保持不变。

- 沿用 [Pink/Cocos 项目配置](../../tools/game-studios/pink-cocos.project.json)、Scene、Prefab、Animation 和原生导入。视觉数值由表现配置管理。玩法表不保存颜色、字号、SpriteFrame 或动画对象。
- 读取当前 `.pink/settings.json`，使用 `tools/pink.cjs` 选择已安装 SDK。新图集由 Pink 导入分配 UUID 后再编写动画/Prefab；已有 `.meta` 和 fileId 原位保留。普通 `npm run build:web` 不调用素材或布局生成工具。
- 只有改动矢量稿或单张高清牌画时，才显式运行 [04A 离线制图](../../tools/author-battle-hud.cjs) 或 [卡内插画离线烘焙](../../tools/author-suit-paintings.py)。运行时只加载烘焙好的图集和切片表。检查透明像素、裁切、边距防串色与 Mipmap 层数。禁用、焦点、悬停、按下与点击范围仍由原生控件管理。
- 交付记录注明对象、状态、日期、源文件、导出物、绑定、适配尺寸、证据、风险与复核人。调参看上表所指文件，版本变化写入[历史记录](art-decision-log.md)，验收结果写入[验收手册](art-validation.md)。

## 卡内画发布检查 · 2026-12-22

- [正式原画清单](../../art-source/ashen-labyrinth/suit-paintings/approved.json)以卡牌稳定编号关联正式卡牌名 PNG 文件和 SHA-256，例如「打击.png」。使用 `Get-FileHash` 读取并转为小写。核对编号与原画后，将登记项和文件同批交付。试绘、已选、已接入、实机终审各有独立记录。禁止自动把目录里的图片全部登记。
- `node tools/check-card-illustrations.cjs` 核对制作表。运行 `python tools/author-suit-paintings.py` 前需要 Pillow。烘焙脚本先检查整个正式目录。登记文件缺失、内容不符、编号未知、图片无法解码、非正方形或混入未登记 PNG 时停止，不改图集。指定图集没有任何已批准原画时也停止。通过预检后，未登记格位沿用首次烘焙时的 `_legacy-sheets` 快照，保留快照与原图集 UUID。脚本只在显式调用时运行。
- 2026-12-26 全部 76 张独立原画已登记。foundation 为 2 × 2，边长 2048，每格 1024，有效边长 1014。其余八张图集含 movement、fortune 均为 3 × 3，边长 2046，每格 682，有效边长 672。每侧延展 5 像素，采用线性 Mipmap，逐张以实际图宽切片。
- [原画烘焙](../../tools/author-suit-paintings.py)在资源目录之外的同卷临时目录编码并核验 PNG，再替换完整文件，避免 Pink 在写入过程中导入残缺图集。先检查构建日志的导入错误，再对照源图、library 和 Web Desktop 的原生 PNG。使用[正式卡图检查](ui/suit-release/check.cjs)同时确认图集指纹与切片导入状态。验收见[本次接入记录](art-validation.md#suit-release)。
- 检查 `python tests/test_suit_paintings.py` 和 `node --test tests/shoulder-suit-art.test.cjs`。前者在独立副本验证缺失、误放、篡改和重复烘焙，后者检查切片覆盖、复用和加载失败重试。画面观察另记在验收手册。
