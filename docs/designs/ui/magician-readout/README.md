# The end · 魔术师战斗信息 · 花色

## 2026-12-31 · 能量球上方的 L2 四面骰

[正式材质与制作方法](material/README.md) · [站位和落地复核](../../art-validation.md#die-l2)

战斗骰、遗物和手牌使用同一套暖浅金材质。展开的骰面在左侧留出边距，抛骰前回到能量球中线上。原有计时、手势和花色逻辑沿用。后文的旧位置、材质仅作为历史记录。


## 2026-12-30 · 03 高位直落已接入

新增筹码从血条前景逐枚落回原图标，先快后慢只作用于显示数字。实际可押余额立即生效。再次获得时从当前读数继续计数，后续筹码接到已有落点时间之后。下注扣除、押中与退回本金沿用原有处理。同次结算如另有被动收入，只为新增部分播放。读档、减少动态效果、离开战斗和撤回不遗留筹码。

- `assets/game/presentation/ui/BattleVitalModel.ts` 核对赌单及返还数量。`BattleVitals.ts`、`effects/StatusMotion.ts` 和 `effects/StatusStrip.ts` 负责计时、余额读数、图块复用与绘制层级。画面不写入战斗余额或存档。
- `status-badges.js` 分离原倾斜筹码的上层。`node tools/author-magician-readout.cjs --chip-only` 单独生成这一格。图集 `assets/resources/art/magician-readout.png` 沿用旧尺寸，原有 87 个图块不变，单枚位于 `MagicianReadoutModel.ts` 的 `tiles.singleChip`。
- 从项目根目录运行 `npm run build:web`、`node tools/stage-art-review.cjs`，再运行 `node output/designs/ui/magician-readout/chip-gain/serve.cjs --native`。使用输出的地址进行隔离试打。`stack.html` 为卡牌获取，`eight.html` 和 `many.html` 按结束回合可分别获得 8 与 20 枚。试打期间运行同一目录下的 `native.cjs`、`count.cjs`、`verify.cjs`，录像工具使用 ffmpeg。
- [实机原速](../../../../output/designs/ui/magician-readout/chip-gain/native/count.mp4) · [半速](../../../../output/designs/ui/magician-readout/chip-gain/native/count-slow.mp4) · [完整战斗](../../../../output/designs/ui/magician-readout/chip-gain/native/battle.mp4)。正式证据在 `viking://~/resources/projects/the-end/designs/ui/magician-readout/chip-gain/native/`。同级 `side/`、`directions/`、`volume/` 只保存选稿过程。

## 2026-12-29　现行版本

用户已选 01 柔亮并接入正式战斗。四种花色集齐后整骰渐亮，保留单花刻印呼吸与 02 展开面。《封盘》在四花齐亮时额外抵挡一次扣血。实机验证入口为 `tools/qa/closing-bell.cjs`。下方三档对照为历史选稿。

同日确认 02 中亮。仅展开平面随折叠进度补光。卡牌中央小骰与起始遗物在同一花色下共用原生 SpriteFrame，手牌就绪光另行叠加。以 `node tools/qa/shared-die.cjs` 核对。[实机方片](../../../../output/verification/die-approved-mid/diamond.png) · [染色前后](../../../../output/verification/die-approved-mid/hands.png)。

已选浅金并接入 Pink/Cocos。旧版战斗骰位于结束回合上方，现已移至能量球上方。单击沿折痕展开为横向平行四边形，再单击合拢。按住拖动只改变观察面。掷骰先合拢，原地抛起再落下，结果保持收拢。当令呼吸，四花渐亮。正式入口为 `MagicianReadout.ts` 与 `BattleDiePose.ts`。下面是历史试稿。[实机录屏](../../../../output/verification/magician-light-gold/local-toss/battle.mp4) · [四面齐亮](../../../../output/verification/magician-light-gold/local-toss/four-lit.png)

2026-12-28　第一步评审稿，未选定，未接入。花色与押注分别经用户评审通过后才可以实装。本轮只看花色，不改玩法和正式资源。

[对照图](../../../../output/designs/ui/magician-readout/comparison.png) · [现状](../../../../output/designs/ui/magician-readout/original.png) · [A](../../../../output/designs/ui/magician-readout/A.png) · [B](../../../../output/designs/ui/magician-readout/B.png) · [C](../../../../output/designs/ui/magician-readout/C.png)

同一张横屏游戏截图，固定四面骰、生命条和花色顺序。A 用深浅，B 用空心和实心，C 在 B 上抬高当令花色并换成弧线。只用图形。第一行读实际开局，第二、三行仅在评审页模拟三灯、四灯，未模拟满轮结算。仅看单遗物构图，未评审多遗物位置、额外当令及动效。

评审页只读取截图和初始花色。对应游戏来源为 `assets/game/presentation/ui/BattleRelicBar.ts`、`assets/game/core/content/CardTypes.ts` 及 `assets/game/core/queries/SuitQueries.ts`。已检查重新构建的 Web Desktop，临时信息栏已撤回，画面保留原四面骰。

从项目根目录运行 `node docs/designs/ui/magician-readout/capture.cjs` 会自动在 `output/designs/ui/magician-readout/` 执行。打开生成的 `index.html`，点击任意一格看全屏构图，点击画面返回。按 0 查看原图，A、B、C 切换方案，上下键切换样例。

## 能量豆周围的花色灯与押注

2026-12-28　The end · 位置试配，用户评审前不实装。前一轮的单遗物截图继续留作参照。这次只讨论花色灯和底池、押注的相对位置，未确定图标、动效或正式玩法。

[满手牌局部](../../../../output/designs/ui/magician-readout/wager-board.png) · [悬停](../../../../output/designs/ui/magician-readout/wager-hover.png) · [五张手牌](../../../../output/designs/ui/magician-readout/wager-five.png) · [单押](../../../../output/designs/ui/magician-readout/wager-single.png) · [无押注和筹码](../../../../output/designs/ui/magician-readout/wager-clear.png)

- [A](../../../../output/designs/ui/magician-readout/wager-A-10.png) 上方横排灯，底池和赌单下方并列。
- [B](../../../../output/designs/ui/magician-readout/wager-B-10.png) 赌单在上，花色灯在右，底池在下。
- [C](../../../../output/designs/ui/magician-readout/wager-C-10.png) 灯沿能量豆上缘排布，右边一枚筹码压住单张或两张小牌，下方保留可用底池。
- [D](../../../../output/designs/ui/magician-readout/wager-D-10.png) 两个押注目标直接挂筹码，下注总额仅在下方出现一次。要留意与点灯、当令的混淆。

底图在隔离的 Web Desktop 战斗中调用原有组件展示 10 件遗物、4 个状态和 5 张或 10 张手牌。对照页单独叠放图形，示例为方片当令，三灯亮，可用 8，黑桃与红桃共押 5。只检查了 1440 × 900 静置和第一张牌悬停。未验证任意设备、拖牌、双位数或正式赌局模式。底池和赌单来自不同概念，参见 `assets/game/core/systems/suits/SuitWagers.ts`。能量与牌堆挂点见 `assets/game/presentation/ui/BattleWindowLayout.ts`。

本地依次运行 `node docs/designs/ui/magician-readout/energy.cjs`、`node docs/designs/ui/magician-readout/wagers.cjs`。打开输出目录的 `wagers.html`，点击放大或返回。A 至 D 切换布局，0 查看底图，5、T、H 切换手牌样例，1、3、4 切换灯数，N、Z、X、V 切换无筹码、仅底池、单押、双押。

## A 横排 · 筹码与押注上移

2026-12-28　The end · 用户选择 A 的横排花色并要求将两项读数放在花色上方。调整稿待评审，未接入。上排左侧显示可用筹码，右侧显示整笔押注的花色与金额。由无筹码切换到单押、双押时，花色、能量、抽牌堆不移动。沿用原试配的图标和示例数值。

[四种状态](../../../../output/designs/ui/magician-readout/above-states.png) · [原稿与三档间距](../../../../output/designs/ui/magician-readout/above-spacing.png) · [单押](../../../../output/designs/ui/magician-readout/above-single.png) · [双押](../../../../output/designs/ui/magician-readout/above-double.png) · [满手牌悬停](../../../../output/designs/ui/magician-readout/above-hover.png)

复用上轮 1440 × 900 的实机底图。在本节对照中 A 是原布局，A1 至 A3 仅调整筹码一行的位置，评审页默认显示中档 A2。用 `node docs/designs/ui/magician-readout/wagers.cjs --above` 从同一批底图生成 `wagers-above.html`，点击查看全图或返回。生成来源为 `wager-study.js`、`wagers.cjs`，与游戏运行时隔离。

## 横排花色灯 · 造型试配

2026-12-28　The end · 未选稿、未实装。保留筹码和押注居上、横排花色居中、能量在下的相对位置。00 为对照，01 用有方向的笔锋收尾，02 尝试折纸切面，03 沿用骰面浅刻思路，04 结合笔锋与弧形折角。所有新稿用轻微抬升、暖色和下方短弧标记当令，空心表示未点亮。图形选择仍须另审。

[三灯](../../../../output/designs/ui/magician-readout/ink-comparison.png) · [单灯](../../../../output/designs/ui/magician-readout/ink-opening.png) · [四灯](../../../../output/designs/ui/magician-readout/ink-full-set.png) · [01 整屏](../../../../output/designs/ui/magician-readout/ink-01.png) · [04 整屏](../../../../output/designs/ui/magician-readout/ink-04.png)

从根目录运行 `node docs/designs/ui/magician-readout/wagers.cjs --ink`。同一批实机截图叠加独立图形，评审源为 `suit-ink.js`、`energy-template.html` 和 `wagers.cjs`。打开 `suit-ink.html`，点击看整屏或返回，O、A、B、C、D 对应 00 至 04，1、3、4 切换点灯数。仅评审图标在指定战斗底图上的静态可读性。

## 花色灯 · 01 造型与 04 材质

2026-12-29　The end · 组合试配，未定稿、未实装。01 保留原样供对照。A 保持 01 的四个轮廓和倾角，使用 04 的纸面渐变、卷边、高光和折角暗面。B 在 A 上仅把卷边阴影不透明度降至 54%。筹码、押注、花色灯、能量豆的位置保持不变。

[并排对照](../../../../output/designs/ui/magician-readout/mix-comparison.png) · [开局](../../../../output/designs/ui/magician-readout/mix-opening.png) · [三灯](../../../../output/designs/ui/magician-readout/mix-three.png) · [A 全景](../../../../output/designs/ui/magician-readout/mix-full-set.png) · [B 全景](../../../../output/designs/ui/magician-readout/mix-light.png) · [A 悬停](../../../../output/designs/ui/magician-readout/mix-hover.png)

评审源沿用 `suit-ink.js` 与 `wagers.cjs`。从根目录运行 `node docs/designs/ui/magician-readout/wagers.cjs --mix` 生成 `suit-mix.html`。O、A、B 查看对应整屏，点击返回对照。复用现有实机底图，检查了四个轮廓和角度的一致性。

## 血条右侧 · 四灯全亮后呼吸

2026-12-29　The end · 用户指定调整位置和触发条件，独立评审，未实装。筹码和赌单在上，四花色在下，整组移到生命条右侧以避开人物。能量豆、状态栏、遗物栏和抽牌堆保持原位。当令花色保留暖金色，取消下方指示弧。一至三灯保持静止，四灯全亮才从原亮度开始同步呼吸，少一灯即停止。四灯齐备只表示亮灯状态，未触发满轮奖励。

[点亮过程](../../../../output/designs/ui/magician-readout/four-lights.gif) · [整屏](../../../../output/designs/ui/magician-readout/four-lights.mp4) · [三灯](../../../../output/designs/ui/magician-readout/three-steady.png) · [四灯](../../../../output/designs/ui/magician-readout/four-lit.png) · [三档强度](../../../../output/designs/ui/magician-readout/four-variants.png)

示例用组合 B 材质和 02 柔光。以 1440 × 900 实机底图试配，检查了 1→2→3→4→3→4，所有位置固定，满灯时仅光层透明度变化。评审源为 `lamp-motion.js`、`lamp-motion.cjs`、`suit-ink.js` 与 `wagers.cjs`。复用 `energy.cjs` 生成的底图，运行 `node docs/designs/ui/magician-readout/lamp-motion.cjs`，分别加 `--gif` 或 `--full` 导出。打开 `four-lights.html`，R 重播，数字 1 至 4 切换灯数，Q/W/E 选强度，空格暂停。

### 历史对照

[逐灯呼吸](../../../../output/designs/ui/magician-readout/suit-breath.gif) · [跳动](../../../../output/designs/ui/magician-readout/suit-bounce.gif)。两版均已停用。

## 手牌上方的花色灯与状态栏筹码 · 2026-12-29

The end · 用户指定新布局，独立战斗评审，间距未定，未替换正式版本。所有方案都让可用筹码和押注总额进入主角血条下的状态行，用叠筹码和一张或两张花色牌表示，数字沿用状态层数。状态较多时向右延伸。手牌上方居中放置四盏花色灯，保留四灯全亮时的 03 同步呼吸光。中央牌放大时避开牌顶。A、B、C 在 1440 × 900 画面下分别留约 16、28、40 像素。没有改玩法、存档或基础数值。

[三种间距](../../../../output/designs/ui/magician-readout/hand-distances.png) · [状态图标](../../../../output/designs/ui/magician-readout/hand-badges.png) · [B 整屏](../../../../output/designs/ui/magician-readout/hand-B.png) · [满手悬停](../../../../output/designs/ui/magician-readout/hand-hover.png) · [手机横屏](../../../../output/designs/ui/magician-readout/hand-landscape.png) · [实机录屏](../../../../output/designs/ui/magician-readout/hand-play.mp4)

实机评审通过隔离页面复用 `BattleVitals`、`StatusStrip`、`HandPresentation` 和 `MagicianReadout`。新排布仅在评审页运行。复核过 5 张、10 张、悬停、6 个状态、入局后点亮第四灯、开奖后移除赌单和更新底池。根目录运行 `node docs/designs/ui/magician-readout/hand-status.cjs`，加 `--record` 录制出牌，加 `--serve` 开启本机 7518 试打，按 A/B/C 切换。刷新后回到预设的评审局。

## 双排状态与抽牌堆同款剑 · 2026-12-29

**2026-12-31 更新。** 用户已选中间的同款双剑，常态和 D1 交锋均已接入。制作与复核见[双剑交锋](../enemy-turn-intent/README.md)。以下是 12 月 29 日的历史试配记录。

The end · 用户指定方向，独立实机试配，等待评审。延续状态栏下方的可用筹码与整笔押注，主角每行最多四项。可用筹码与押注优先排在一起，行末只有一个空位时并入第二排。金额达到三位数时预留两个格子。状态减少后回排。花色位置沿用离手牌 28 像素的评审间距，未变更玩法。

[状态图标 A、B、C](../../../../output/designs/ui/magician-readout/rows-choices.png)复用 `docs/designs/ui/battle-vitals/paint.js` 的 C2 投影、绘图比例和明暗处理。A 暖色叠筹和小牌，B 斜叠筹码与青色小牌，C 单枚筹码和直接展示的花色。[战斗全景](../../../../output/designs/ui/magician-readout/rows-B.png) · [手牌悬停](../../../../output/designs/ui/magician-readout/rows-hover.png) · [横屏](../../../../output/designs/ui/magician-readout/rows-landscape.png)。

[攻击意图对照](../../../../output/designs/ui/magician-readout/rows-blades.png)从左到右为旧双剑、抽牌堆同款双剑、同款单剑。沿用 `art-source/ashen-labyrinth/interface/pile-swords.svg` 中 draw 的剑刃与剑柄原稿。默认保留双剑和 D1 交锋，未修改数字、意图规则或判定。[双剑动作](../../../../output/designs/ui/magician-readout/rows-clash.gif) · [完整记录](../../../../output/designs/ui/magician-readout/rows-turn.mp4)。

`hand-status.cjs` 在隔离页面加载 `status-study.js`、`status-badges.js`、`sword-study.js`。按 A/B/C 切换状态图标，O/Q/W 切换原稿、同款双剑与单剑。试打页刷新后回到固定案例。检查了 2 至 6 项回排、两次怪物交锋及开奖后的移除。新布局和图标尚未接入正式构建。

## 押错退场 · 2026-12-29

The end · 2026-12-29 选定 03 撕开，已接入正式战斗。见[实机验证](../../art-validation.md)。用户已取消下注和押中专属演出。此次只对照赌单最终亏损时的退场动作，不改余额、赔率、发牌、花色或音频。01 失色下沉，02 两张象牙牌错开滑落，03 沿斜口撕开。实际结算从 `SuitWagers.ts` 读取，只有同一张赌单的最终结果为 loss 且已撤单才可播放。未完成的补掷选择、退回本金和押中都不触发。

[正常速度](../../../../output/designs/ui/magician-readout/loss.gif) · [半速](../../../../output/designs/ui/magician-readout/loss-slow.gif) · [等待改运](../../../../output/designs/ui/magician-readout/loss-pending.png) · [实机画面](../../../../output/designs/ui/magician-readout/loss-2.png)

`loss-capture.cjs` 在独立 Web Desktop 存档下使用《提前开奖》结算，用 `loss-study.js` 在同一局画面回放三版，复核结算前后读数和存档。加 `--guard` 检查退本和命中。运行 `loss-board.cjs` 输出 `loss.html` 及 GIF。评审为模拟的表现层，未替换正式状态动作。

## 重新评审四花色位置与造型 · 2026-12-29

The end · 用户对手牌上方的花色位置与造型仍不满意。本次为四版候选，未选定，未修改运行时。沿用方片当令的实机截图，筹码、赌单和血条都保持原位。[00 原版](../../../../output/designs/ui/magician-readout/placement/00.png) · [构图](../../../../output/designs/ui/magician-readout/placement/overview.png) · [局部](../../../../output/designs/ui/magician-readout/placement/close.png) · [四灯齐备](../../../../output/designs/ui/magician-readout/placement/charged.png)。

- A 指尖牌扇。让花色出现在角色手里的扇形牌面上，最前方的金色牌表示当令。需为角色换姿势时安排挂点。
- B 四瓣印。血条右侧以四个花色围合，放大当令花色。占用面积较小。
- C 顶栏垂签。顶部中央垂下四签，当令签更长。需要与回合提示避让。
- D 展开骰面。四个三角面展开，仍在血条右侧，可直接与 B 比较。

在根目录运行 `node docs/designs/ui/magician-readout/placement.cjs`。在独立浏览器只隐藏原花色灯，读取常规、十张手牌、悬停的画面，再通过 `placement.html` 生成 `output/designs/ui/magician-readout/placement/index.html`。支持拖动、缩放、拆开位置和造型试配及模拟点灯。以 1440 × 900 为坐标基准，四灯齐备保留呼吸光，未模拟角色动作和真实回合结算。

## 2026-12-29　魔术师四面骰 · 白塑料与红印

The end · 候选评审，尚未选定。沿用 R3 圆角、直棱和四个实心花色的凹刻。参考[《大富翁 11》截图](https://videogamesplus.ca/products/richman-11-playstation-4)的红点白骰和[国立台湾历史博物馆藏塑料骰子](https://collections.nmth.gov.tw/CollectionContent.aspx?a=132&rno=2001.001.0359.0004)的红黑点色。四面用同一色填刻是本次试配。00 黑刻对照、01 朱红、02 正红、03 深红共用光位和构图，默认显示 02。

[大小对照](../../../../output/designs/ui/magician-readout/die-table/scales.png) · [观察](../../../../output/designs/ui/magician-readout/die-table/studio.png) · [常驻](../../../../output/designs/ui/magician-readout/die-table/hud.png) · [展开](../../../../output/designs/ui/magician-readout/die-table/unfold.mp4) · [轻掷](../../../../output/designs/ui/magician-readout/die-table/cast-0.mp4) · [弹滚](../../../../output/designs/ui/magician-readout/die-table/cast-1.mp4) · [长摇](../../../../output/designs/ui/magician-readout/die-table/cast-2.mp4)

在独立样机中，拖动只看面，松手短暂停留后回到当令。双击沿棱展开或合拢，当令居中，实心为已亮，空心为未亮。摇骰从屏幕中间弹起，停定后单独显示黑色结果。采用录制的战斗底图与固定演示序列，重播不改变灯数。正式牌面、遗物、掷骰规则和存档都没有替换。小尺寸对照沿用手牌分隔线和原始比例，未设定触发配色。

由项目根目录运行 `node docs/designs/ui/magician-readout/die-table.cjs --ink` 生成 `output/designs/ui/magician-readout/die-table/index.html`。底图来自现有 Web Desktop 构建，已有底图时可传 `--reuse`。同目录的 `die-scales.cjs` 输出尺寸对照，`die-movie.cjs` 用 FFmpeg 录制。交互和运动分别见 `die-live.js` 与 `die-motion.js`，几何和试配光照共用 `docs/designs/ui/hand-hd/d4/solid/mesh.js`、`studio.js`。

## 2026-12-29　魔术师四面骰 · 红黑填色与白塑料

The end · 用户已指定红桃、方片采用 03 深红，黑桃、梅花采用深黑。白塑料的光泽仍待选稿，整套方案暂未接入游戏。保留 R3 轮廓与直棱，按模型各面的花色确定填色。展开检查时未亮的花色仍用相应颜色的空心刻线表示。

原版一栏保留上一轮的骰身，四栏都用本次指定的红黑色，便于比较。A 柔光、B 亮面、C 高抛光用相同角度和光源，改变反射的清晰程度与强弱。默认预览 C，观察转动时光斑在圆角上的变化。手牌行仅供比较小尺寸可读性，正式遗物与卡面均未重绘。

[四面](../../../../output/designs/ui/magician-readout/die-plastic/faces.png) · [动图](../../../../output/designs/ui/magician-readout/die-plastic/compare.gif) · [同步转动](../../../../output/designs/ui/magician-readout/die-plastic/turntable.mp4) · [尺寸](../../../../output/designs/ui/magician-readout/die-plastic/scales.png) · [战斗底图试配](../../../../output/designs/ui/magician-readout/die-plastic/studio.png) · [展开](../../../../output/designs/ui/magician-readout/die-plastic/net.png) · [弹滚](../../../../output/designs/ui/magician-readout/die-plastic/cast-1.mp4)

运行 `node docs/designs/ui/magician-readout/die-table.cjs` 生成 `output/designs/ui/magician-readout/die-plastic/index.html`。底图与上一轮共用，已有时可传 `--reuse`。同目录的 `die-scales.cjs` 和 `die-movie.cjs` 分别输出对照图与视频。三个命令都支持 `--ink` 复现上一轮单色试配。色档见 `die-study.cjs`，光照与凹刻填色见 `docs/designs/ui/hand-hd/d4/solid/studio.js`。

验证范围包括桌面拖动、四面切换、双击展开与合拢、横屏触控模拟、摇骰和重播。结果来自固定演示序列，未测试正式战斗或手机真机。

## 2026-12-29　魔术师独立战斗骰 · 结束回合上方

The end · 交互与位置按用户指定，材质待选，未替换正式游戏。左上角职业遗物照常显示。独立战斗骰以「结束回合」的水平中心为准，常驻按钮上方。按住拖动只转动模型，松手短暂停留后回到当令。双击围绕同一挂点展开四面，再次双击原地合拢。没有查看弹窗和背景遮罩，按钮点击区保持独立。展开时当令留在中心，未点亮的花色用空心刻线。旧样机中点击遗物转到中央的查看方式留档。

参考用户上传的多面金属骰实物照片，保留白塑料作对照。外棱和三角内板之间压入暗槽，黑桃、梅花深黑，方片、红桃 03 深红。A 浅金、B 暖铜、C 古铜共用模型和光位。B 为评审页初始展示，尚未定稿。手牌小图只检查缩放效果。

[材质](../../../../output/designs/ui/magician-readout/die-metal/scales.png) · [四个面](../../../../output/designs/ui/magician-readout/die-metal/faces.png) · [转动](../../../../output/designs/ui/magician-readout/die-metal/turntable.mp4) · [战斗常态](../../../../output/designs/ui/magician-readout/die-metal/live-folded.png) · [战斗展开](../../../../output/designs/ui/magician-readout/die-metal/live-spread.png) · [原位交互动图](../../../../output/designs/ui/magician-readout/die-metal/gesture.gif)

在项目根目录运行 `node docs/designs/ui/magician-readout/die-table.cjs --metal` 后，使用 `node docs/designs/ui/magician-readout/die-trial.cjs` 打开本机服务输出的地址。该地址加载现有 Web Desktop 战斗，停用存档，预览层读取实际花色并只在该预览帧中隐藏旧花色灯。直接打开 `output/designs/ui/magician-readout/die-metal/index.html` 是使用战斗底图和固定结果的离线样机。独立骰的挂点和输入见 `die-field.js`、`die-live.js`，金属模型与表面参数见 `die-alloy.js`，样本和录制命令沿用 `die-scales.cjs --metal` 与 `die-movie.cjs --metal`。

在 Web Desktop 试配中，拖动、展开、合拢前后比对了战斗状态，保持展开时点击结束回合可进入第二回合。离线样机另测了横屏触控模拟，未做手机真机或完整游戏回归。

## 2026-12-29　魔术师四面骰 · 低反光与四花齐亮

The end · 用户要求降低骰体反光。战斗骰四花齐亮时，四个花色要使用手牌满足前置条件的发光效果。遗物、手牌、独立战斗骰统一样式仍在评审，B 缎面为预览默认，暂未替换正式资产。

三个位置沿用 R3 圆角、直棱、P5 姿势和红黑凹刻。原版暖铜为战斗骰材质参照，A 柔光、B 缎面、C 哑光降低反射。遗物和手牌共用一份小尺寸渲染，收窄三角槽并增大花色。左上角遗物展示当令，不随四花齐亮闪动。手牌沿用原有前置和可用性判断。战斗骰独立放在结束回合正上方，双击原位展开。四个不同花色都亮时，所有面沿用手牌的暖白色刻印和衰减，只调节刻印亮度，按战斗界面的灯光节奏同步呼吸。开启减少动态效果时保持峰值。

[反光对照](../../../../output/designs/ui/magician-readout/die-unified/scales.png) · [发光对照](../../../../output/designs/ui/magician-readout/die-unified/light.png) · [同屏查看](../../../../output/designs/ui/magician-readout/die-unified/full-peak.png) · [呼吸动图](../../../../output/designs/ui/magician-readout/die-unified/breath.gif) · [原位展开视频](../../../../output/designs/ui/magician-readout/die-unified/breath.mp4) · [战斗试亮](../../../../output/designs/ui/magician-readout/die-unified/live-charged.png)

在项目根目录运行 `node docs/designs/ui/magician-readout/die-table.cjs --unified`。同目录的 `die-scales.cjs`、`die-light.cjs`、`die-movie.cjs`、`die-trial.cjs` 也使用 `--unified`。直接打开 `output/designs/ui/magician-readout/die-unified/index.html` 可比较材质，离线用固定战斗样本。实机试配服务单独映射 B 版手牌和遗物图集。「试亮四面」只改变预览层，不修改手牌条件或存档。发光共用 `docs/designs/ui/hand-hd/d4/solid/studio.js` 的 engravedLight，图集生成见 `die-atlas.cjs`，四花判断与演示见 `die-live.js`。

检查了四面明暗、原位操作、战斗数据和下一回合。红桃中心的同尺寸取样中，新旧手牌均为 RGB 245、235、195，战斗骰峰值为 242、232、192。浏览器横屏触控模拟中，在未强制试亮时集齐第四个花色会自动点亮。未测手机真机。

## 2026-12-29　魔术师四面骰 · 浅金与古铜

The end · 用户要求两种金属色分别试配，尚未选定或接入。沿用 B 缎面的反光强度与同一套造型，各自统一职业遗物、手牌中间的小骰和结束回合上方的战斗骰。深红、深黑、四花齐亮与手牌暖白刻印逻辑不变。浅金的常态花色容易辨认，古铜能让同样亮度的刻印更显眼。

[材质与缩放](../../../../output/designs/ui/magician-readout/die-alloys/scales.png) · [手牌，上浅金下古铜](../../../../output/designs/ui/magician-readout/die-alloys/hands.png) · [展开与齐亮，左浅金右古铜](../../../../output/designs/ui/magician-readout/die-alloys/comparison.gif) · [浅金战斗](../../../../output/designs/ui/magician-readout/die-alloys/lit-20.png) · [古铜战斗](../../../../output/designs/ui/magician-readout/die-alloys/lit-21.png)

项目根目录运行 `node docs/designs/ui/magician-readout/die-table.cjs --alloys`，可在 `output/designs/ui/magician-readout/die-alloys/index.html` 切换两版与 B 对照。实机使用同目录的 `die-trial.cjs --alloys` 试浅金，加 `--bronze` 试古铜。两次战斗均确认原位拖动、双击展开、试亮时未更改战斗数据，展开时仍能点击结束回合进入第二回合。正式资源未更换。
