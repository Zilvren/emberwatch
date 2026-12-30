# 卡牌组件设计

**2026-12-21 · 高清牌面已接入。** 用户选定 2 倍文字绘制精度，并要求优化卡框和插画的锯齿，同时保持动画流畅。牌名、费用、类型、主次效果及物资牌正面文案沿用定稿布局，原生 Label 在 2 倍文字像素尺寸下绘制并以 0.5 倍局部比例显示。描边和阴影同倍率调整。原生卡框、插画、帘布、牌底图集启用 Mipmap 三线性采样。Web Desktop 构建同时包含 WebGL 1 和 WebGL 2，支持 WebGL 2 的环境优先生成非二次幂图集的多级纹理。实机对照与性能数据见 [战斗手牌](battle-hand/current/README.md)。

**2026-12-21 · 手牌随张数缩放。** 《The end》战斗中，牌少时放大整张牌，每多一张都略微缩小。抽牌时随飞行节奏逐张让位，出牌时余牌平滑放大并靠拢。悬停和选中保持阅读尺寸。规则已明确，具体比例和节奏待玩家试玩。参数见 `assets/config/presentation/motion.json`，实现和验证见[战斗手牌](battle-hand/current/README.md)。

**2026-12-21 · 00 原稿／花色发光试配。** A／R3 骰子在常态与前置满足时采用相同的铜面受光，暖白光沿当前正面花色的凹槽分布，试用 02 标准光宽。无花色采用 00 原稿，四面刻问号。问号相对各自三角面采用 0°、180°、300°、60° 的朝向，使用加宽的 04 试配刻纹。有花色的四个面分别刻四种花色，正面随当前有效花色转向。卡面中央骰子底缘相对原位置下移 4 个母版像素，按此挂点等比例放大约 10%。见[亮度、位置及尺寸对照](hand-hd/d4/solid/README.md)、[局部发光对照](../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-faces.png)和[问号加宽与朝向](../../../output/designs/ui/hand-hd/d4/solid/light/question-wide-faces.png)。

**2026-12-21 · 顶光试配。** P5 摆放的顶光偏亮，当前将上方主光及相关高光系数设为原照明的 0.84。常态与触发共用该照明，正面花色发光使用原 02 光宽。见[顶光递进对照](../../../output/designs/ui/hand-hd/d4/solid/light/top-light-compare.png)。

**2026-12-21 · P5 摆放角度。** 玩家提供红桃骰的自由视角截图，采用三维正交投影拟合后的姿势为 P5。`studio.js` 统一提供预览和 `divider.js` 图集烘焙所用姿势参数。当前五种骰面共用 P5，见[参考图复现](../../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-match.png)与[P5 现行刻印效果](../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-faces.png)。

**2026-12-21 · 花色实心凹刻已选。** 有花色的四个面以原 B1 轮廓的闭合区域实际下凹，前置满足时正面刻面亮起。用户选定 03 深刻实心，见[实心凹刻深度对照](../../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-compare.png)及[各花色触发效果](../../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-faces.png)。

**2026-12-21 · 帘布尺寸已选。** 用户选定约缩小 18% 的右侧方案。原生游戏与卡牌工坊共用 `assets/config/presentation/theme.json` 中的布局数据。帘布逻辑尺寸从 68 × 126 收至 56 × 103，`curtainDrop` 从 78 调整至 66.5，母版顶部挂点为 Y=49。四种帘形统一使用该比例，高清评审页从主题数据取得缩放比例。见[帘布尺寸对照](../../../output/designs/ui/hand-hd/curtain-scale.png)和[实机单卡](../../../output/designs/ui/hand-hd/curtain-game-card.png)。

## 2026-12-20 · 低位扇面、完整描述与杀戮尖塔 2 摆法

以用户提供的露出高度参考图与《杀戮尖塔 2》手牌扇面为准。撤销此前收拢态 `handReadOffset: 66` 对插画、帘布、分隔线与文字的内部上移压缩，常态与悬停全程保持定稿模板原比例（零内部变形、无牌底大片空黑板）。手牌对称居中铺满抽/弃牌堆之间（`handX = 0`），沿二次圆弧排列，中间牌弧度显著增强并常驻展示牌名、类型与两行效果描述，外侧牌沿弧自然低落贴近参考高度；5 张舒展少重叠（约 6%），8 张约 7% 叠边，10 张平滑缩放至 0.82 并自然扇面叠放（约 18.5%），悬停时整张牌抬升摆正 0°、放大至 1.1×，同时左右邻牌平滑向两侧让位。

两侧横屏控件回正至能量球 0.86、结束回合 0.84、抽弃牌堆牌背 0.94。十张实机单牌宽约 132.7 像素，牌名中心间距 106.0 像素。四面骰分隔线继续沿用 A 与 R3（P2 姿势暂用于实机；物资牌使用连续铜线）。

[五张](../../../output/designs/ui/battle-hand/current/hand-5.png) · [八张](../../../output/designs/ui/battle-hand/current/hand-8.png) · [十张](../../../output/designs/ui/battle-hand/current/hand-10.png) · [悬停推开效果](../../../output/designs/ui/battle-hand/current/hand-focus.png) · [实机验证](battle-hand/current/README.md) · [R3 三维造型](hand-hd/d4/solid/index.html)。

下方早期的完整边框、隐藏类型和描述以及 A／B／C 方案保留为历史记录。

## 2026-12-20 · 职业前置标记

《The end》前置效果图案按职业区分。本职业确定采用四面骰，位置待选。无前置效果时不绘制任何职业图案。卡牌有花色时保留 B1 镂空花色，有个人前置时才额外显示立体骰子。条件未满足用暗铜，满足后提亮铜棱。示例「起手拨骰」只显示梅花，「顺风一击」在命中个人条件时亮骰。牌面染色不会凭空增加前置效果。

[整牌对比](../../../output/designs/ui/hand-hd/d4/complete.png) · [触发对比](../../../output/designs/ui/hand-hd/d4/positions.png) · [十张手牌](../../../output/designs/ui/hand-hd/d4/fan.png) · [交互评审](hand-hd/d4/index.html)

模板读取 `CardViewModel.conditionState` 的三态。职业绘制函数由 `hand-hd/d4/die.js` 提供，规则取值见 `assets/game/core/queries/SuitQueries.ts` 的 `onSuitEffect`。保留旧版展示作为对照，未调整运行时。归档于 `viking://~/resources/projects/the-end/designs/ui/hand-hd/d4/`。

## 2026-12-20 · 中央花色 B1 与高清手牌模板

《The end》四面骰。已确认 B1 镂空花色，使用 15 像素的旧铜轮廓。新版保留原有排版与四种帘形，外框和分隔线有三种铜边截面可选。见[高清母版](hand-hd/README.md)、[同位置局部对照](../../../output/designs/ui/hand-hd/craft.png)和[独立评审页](hand-hd/index.html)。使用[手牌模板](hand-template.html#suitStudy)或[交互对照页](hand-suit/index.html)查看。00 保留原菱形。有花色的牌用当前 ♠、♦、♣、♥ 轮廓原位替换小菱形，去掉插画上的重复花色方签。无花色且无前置效果的牌和物资使用完整的双铜线，去掉旧菱形。分隔线、帘布、费用和居中牌名都沿用模板。

以 224 × 340 牌面计，中心为 (112, 215.2)。A、B、C 依次为 12、15、18 像素，1、2、3 依次为镂空铜线、下沉刻面、起脊浮雕。四种花色共用一套旧铜材质，靠轮廓辨读。参照[同尺寸做工](../../../output/designs/ui/hand-suit/metal.png)、[局部放大](../../../output/designs/ui/hand-suit/macro.png)、[同做工尺寸](../../../output/designs/ui/hand-suit/size.png)、[留空牌面](../../../output/designs/ui/hand-suit/bare.png)与[原插画试配](../../../output/designs/ui/hand-suit/deck.png)。旧样张中的 B3 保留作比较。新模板固定 B1，方片的腰线内收。无花色牌不再画菱形。

上一轮花色对照由 `hand-suit/suit-divider.js`、`suit-divider.css` 绘制。样牌取自 `CardViewModel.ts`、`SuitArt.ts` 和 `CurtainModel.ts`。[收拢手牌](../../../output/designs/ui/hand-suit/hand.png)按 `HandCard.prefab` 与 `battleHandSlots` 的 1440 × 900 排布模拟，十张时相邻牌会遮住部分中央纹。检查了模板切换，未替换游戏运行时。后续接入 `assets/game/presentation/cards/CardPresentation.ts` 时须保留染牌来源提示、当令与敌方标记，条件亮起时避免再画一颗菱形。

新母版归档于 `viking://~/resources/projects/the-end/designs/ui/hand-hd/`。原花色对照归档于 `viking://~/resources/projects/the-end/designs/ui/hand-suit/`。

## 2026-12-20 · 战斗手牌和回合操作

适用于 The end 的 `assets/TheEnd.scene` 和 `assets/prefabs/screens/BattleScreen.prefab`。用户已明确手牌下沉、悬停露出整张、向两侧展开以及牌名居中的要求。以下实现已接入，弧度、间距和控件外观待用户审阅。卡面模板仍用[定稿手牌](hand-template-final.png)。

**牌名以每张卡的中线为准。** 静置时保留费用、帘形、插画、分隔纹和牌名。即使相邻牌遮住部分字，名称也保持原模板的水平位置、字级和文字框宽度。收起时隐藏类型和规则区文字，防止屏幕下沿出现半行说明。玩家可以从露出的插画或牌名悬停查看。

**上沿中间高，两侧低。** 只改变倾角会让两侧牌角翘起。`assets/game/presentation/cards/CardMotionCurves.ts` 的 `battleHandSlots` 先算倾斜后最高的牌角，再沿弧线安排牌心。五张牌从左到右取 11°、5.5°、0°、−5.5°、−11°，多于五张时保持外倾范围，缩小间距。手牌原点贴在可见画布底边。窄屏把操作控件排在手牌上方，出牌区域的下边界独立保留，见 `ui/BattleWindowLayout.ts` 和 `ui/TideBattleLayout.ts`。

**悬停立即展开。** `HandPresentation.ts` 以静止的牌名区域判定重叠牌，并保留抬起后的命中区域。`CardInteraction.ts` 将当前牌移到最前、扶正并完整显示，移开后收回。已选攻击牌保持展开，瞄准和拖牌时仍可读到卡牌效果，右键可取消。减少动态效果时直接切换位置。触屏按住原位也能看全牌面。`CardResolveShowcase.ts` 从玩家实际看到的牌面位置开始出牌展示。

手牌参数在 `assets/config/presentation/motion.json`。当前间距 −12，弧度参数 5，角度步长 5.5°，悬停缩放 1.08 倍，过渡 0.14 秒。`hoverLift` 表示完整露出后再留的底部距离，默认 28 个手牌坐标单位。2026-12-30 已确认悬停延时 B 档。`cards.tooltipDelay` 默认 0.3 秒，仅控制[卡侧说明](tooltip-review/README.md)开始淡入的时机。换牌从头计时，移开即收起。下文早期方案中的 1.5 秒只作历史记录。工坊「动效 → 手牌与悬停」共用这套计算。

**四个控件沿用手牌的视觉规则。** 左下抽牌堆保留明亮上行石阶，右下弃牌堆保留暮色拱洞。两叠牌的张数放在深石底，空堆插画压暗。能量使用卡牌费用的同一枚火焰，突出剩余量，右侧小字给出上限，归零时火焰转灰。「结束回合」采用深石底、细铜内弧边和宋体标题，保留键盘焦点、按压、禁用和额外回合文案。原生装配见 `tools/battle-hud-art.cjs`、`ui/BattleControls.ts`、`cards/CardFaceAssets.ts` 和 `primitives/DeckStackGraphic.ts`。在工坊「主题 → 组件色板 → 战斗手牌区控件」调色，数据保存到 `assets/config/presentation/theme.json` 的 `layers.BattleControls`。

**技术验证与视觉观察。** Pink/Cocos 桌面构建、类型检查和 300 项自动测试通过。使用临时战斗实测点选、拖牌瞄准、右键取消、牌堆读数和弹窗、连续出牌、键盘结束回合、减少动态效果和触摸模拟。五张及十张排版样例中，牌名横坐标均为 0，文字框宽 146.16，浏览器实测字号 18。1440 × 900 下，悬停时卡面下沿距画布底部约 26 像素。十张为独立排版样例，能量耗尽画面来自实际出牌。相关用例见 `tests/battle-window.test.cjs`、`tests/card-motion.test.cjs`、`tools/qa/battle-hand.cjs`、`tools/test-workshop-web.cjs`。以上检查不代表用户已经确认美术效果。

[实机对照页](../../../output/playwright/hand-reveal-20261220/battle-hand/index.html) · [收起](../../../output/playwright/hand-reveal-20261220/battle-hand/rest.png) · [十张时悬停](../../../output/playwright/hand-reveal-20261220/battle-hand/ten-hover.png) · [测量记录](../../../output/playwright/hand-reveal-20261220/review-results.json)

最终居中版的 [Web 回归](../../../output/playwright/hand-reveal-20261220/verified/result.json)覆盖首领通关、裂隙撤离和失败返营，共执行 269 条游戏命令，记录 451 次界面输入。[工坊回归](../../../output/playwright/hand-reveal-20261220/verified/workshop/result.json)通过 17 项检查，含悬停「翻找行囊」后核对联动正文。对照页和 20 张图片归档于 `viking://~/resources/projects/the-end/designs/ui/battle-hand/`。触摸操作使用浏览器模拟，移动设备实机观感待验收。

## 2026-12-18 · 原生卡面与内容工坊

适用项目为 The end。本节为当前工程接入状态，下方日期较早的美术记录供追溯。最新视觉规范见[全项目美术规范](../art-bible.md)与[定稿手牌](hand-template-final.png)。

工坊预览由 `tools/card-editor/faces.js` 和 `card-component.css` 绘制，名称、费用、效果、衍生牌说明与规则词条使用 `assets/game/presentation/cards/CardViewModel.ts`。网页的「试配」可比较帘色、造型和条件反馈，不写入卡牌。攻击和防御保留原帘形，武器与物资按 05 B、02 B、暗灰布面和 02 缝边预览。2026-12-19 用户确认安装当前版本后，四种帘形与三档品级共用同一原生图集。卡内插画仍按独立美术任务评审。

2026-12-19 · The end 内容工坊帘色校准已接入，视觉待用户确认。用户指出武器、能力和物资的蓝、金帘色与攻击、防御不一致。原先两种新增帘形使用 CSS 临时染色，导致布面偏亮。以 `assets/ashen-labyrinth/interface/card-rarity.png` 中攻击、防御两行的普通灰与蓝金贴图为配对参照，按相同灰度测量 RGB 分段曲线。在 `tools/card-editor/index.html` 中设置 sRGB 色彩映射，由 `card-component.css` 对 05 B、02 B 帘形应用。浏览器实际渲染的武器蓝、武器金、物资蓝、物资金平均通道色差从 14.4、18.18、16.2、20.38 分别降至 1.47、1.62、0.87、0.85（RGB 0～255）。普通灰和攻击、防御各档裁区逐像素一致。已检查十二模板、武器与物资单卡试配及 390 像素视口。此次为网页试配校准，原生新帘形图集成品仍待评审。[修正前](../../../output/playwright/curtain-color-review/fabrics-before.png) · [修正后](../../../output/playwright/curtain-color-review/fabrics-after.png) · [十二模板](../../../output/playwright/curtain-color-review/after.png)

2026-12-19 · 帘布亮度试配。用户提出也可将攻击、防御帘布稍微提亮。保留前一轮校准作为 01 对照，02 将攻击提高 12%、防御提高 6%，03 分别提高 21%、14%。只调普通、稀有、罕见帘布的亮度，保留色调与布褶形态。网页 `tools/card-editor/card-component.css` 暂用 02，攻击交叉束紧褶的暗部比防御自然垂弧更重，故提亮幅度稍大。浏览器检查十二组模板与攻击、防御单卡预览通过。最终亮度待用户确认，原生资源后续评审。[三档对照](../../../output/playwright/curtain-brightness-review/compare.png) · [当前工坊模板](../../../output/playwright/curtain-brightness-review/templates.png)

2026-12-19 · 武器、能力与物资帘布亮度和投影迭代。用户要求两种新增帘形稍微提亮，并指出下方两组投影不明确。工坊普通、稀有、罕见三档暂用染色后的亮度 1.07。边缘按原有攻击、防御贴图的阴影效果分为贴边暗影与侧下方柔影，当前采用投影对照 03。`tools/card-editor/card-component.css` 实现，十二模板和两种帘形单卡预览已核对，待用户视觉确认。[亮度三档](../../../output/playwright/curtain-brightness-ability/compare.png) · [投影三档](../../../output/playwright/curtain-shadow-review/compare.png) · [完整模板](../../../output/playwright/curtain-shadow-review/templates.png)

2026-12-19 · 用户反馈上述武器、能力及物资帘布的投影仍偏淡。在卡面实际暗底色上单独比较前版、加深投影和深色长影三档。当前网页采用 03，将贴边暗影加深为近黑色，并加大右下柔影的偏移及模糊半径，保留布面亮度 1.07。`tools/card-editor/card-component.css` 已核对三档品级及单卡表现，视觉待确认。[投影加深对照](../../../output/playwright/curtain-shadow-deeper/compare.png) · [当前模板](../../../output/playwright/curtain-shadow-deeper/templates.png)

2026-12-19 · 用户确认安装以上版本，并要求数据分离。已由确认的网页帘布素材制作 `assets/ashen-labyrinth/interface/card-curtains.png`（1152 × 1848，十二张布面与四张独立投影，三倍设计分辨率）。`artwork.json` 的 `curtainAtlas` 记录裁区几何，`curtainShapes` 配置各卡牌类型的帘形。`theme.json` 的 `curtains` 分别配置四类帘布的亮度、独立投影浓度和横纵偏移，挂点与宽高继续由 `layout` 管理。默认亮度攻击 1.12、防御 1.06、武器／能力与物资 1.07。原攻击、防御包含原画布边阴影，独立投影默认 0；武器与物资经过确认的独立投影默认 1。`CurtainModel.ts` 是共用裁区及参数模型，`CurtainVisual.ts` 与 `card-curtain.effect` 将其应用到 Cocos 卡面，工坊 `faces.js` 和 CSS 使用同一图集。`HandCard`、`RewardCard`、`SelectableCard` 已绑定新纹理及材质，保留旧图集的徽章、分割纹和条件宝石。原生构建、十二款帘布实机组件验证，以及改变帘形、亮度、阴影浓度和偏移的独立草稿试玩均通过。[工坊参数页](../../../output/playwright/curtain-install-20261219/controls.png) · [原生手牌](../../../output/playwright/curtain-install-20261219/native-hand.png) · [原生十二款](../../../output/playwright/curtain-install-20261219/native-12.png) · [测试记录](../../../output/playwright/curtain-install-20261219/native-12.json)。

自 2026-12-18 起，卡面和完整说明引用同一份规则值。`assets/game/core/content/CardText.ts` 处理分类、简述、详情和衍生牌的命名引用。网页聚焦文本框可编辑模板，移开后显示实际句子。比如[翻找行囊](http://127.0.0.1:7460/?card=rummage)的抽牌量读本卡效果，上限读 `limits.combat.handLimit`。这次清理了手牌、物资卡、奖励卡等原生预制体里的旧数字样例，保留挂点、字体、图层、帘形、受光和原生节点。

[卡面排版](http://127.0.0.1:7460/theme?tab=layout)使用 `tools/card-editor/card-layout.js` 预览。手牌的设计坐标为 224 × 340，从左上角起算。可拖动或数值微调插画、帘布与徽章、分隔纹、标题和规则文字。徽章带动同一横向挂点上的帘布，单独拖帘布只调整下垂量。`assets/config/presentation/theme.json` 保存排版与颜色，`CardPresentation.ts` 和 `SupplyCardFace.ts` 按原生尺寸应用。悬停、飞行和出牌节奏从 `assets/config/presentation/motion.json` 读取。本轮保留定稿默认值，网页改动与最终美术验收分开记录。

在[内容工坊](../../card-editor-usage.md)选择图集插画可写入可选 `artKey`。未指定时依照 `assets/config/presentation/artwork.json` 的别名、同名图和 `art` 备用图解析。原生卡面、背包和配方缩略图读取指定图。原有图片与原生资源不由工坊改写。界面验证见[工坊记录](../../card-editor-verification.md)。

## 历史接入记录

- 项目：The end。
- 日期：2026-12-13，Asia/Shanghai（修订自 2026-12-09 悬停全文/抽弃流光束版、2026-12-07 全满画/M1 版、2026-12-06 短垂帘版、2026-12-05 竖签版、2026-12-04 草案与 2026-11-14 初稿）。
- 状态：焦土迷宫「全满画统一 × M1 极简双弦微菱拱 × 实拍风化深石板底 × 悬停 >1.5s 方案 2 素净全文框 × 雾白/暗灰流光束抽弃动效 × 手牌统一捕获态悬停判定」正式实装版（已通过类型检查、244/244 单元测试与 `web-desktop` 构建；悬停修复待用户实机刷新确认）。
- 依据：用户 2026-12-07～2026-12-09 陆续确认：选定 **M1 极简双弦微菱拱**、中央菱形与整卡边框同步呈现**局内前置条件触发指示与呼吸发亮**、删除类型旁冗余 `── ○   ○ ──` 分割线、压缩下半文字区并采用**用户参考同源风化深石板肌理（去底部中央发光）**；2026-12-09 明确**彻底移除卡面内翻面的右键/点击检视全文**，全界面统一为**鼠标悬停超过 `1.5s` 在卡侧弹出「方案 2 · 轻分体素净小框」全文与分体词条/衍生牌栈**（战斗手牌保留右键取消拖动/取消选中）。
- OpenViking：`viking://~/resources/projects/the-end/designs/ui/card-component.md`；保存与回读记录见 docs/openviking-sync-status.json。

## 2026-12-07 · 全满画油画统一 × M1 极简双弦微菱拱精修实装

### 核心升级内容

1. **全量 79 张卡牌统一为焦土迷宫满画油画（消除抠图割裂感）**：
   - 将此前全部 17 件透明抠图/旧卡通贴图道具（15 件合成武器与材料：`打磨菜刀`、`精磨菜刀`、`屠龙宝刀`、`龙血`、`长木棍`、`废钢短刃`、`金属护板`、`粗制长矛`、`钢头长矛`、`盾矛`、`盾矛冲阵`、`盾矛护阵`、`磨刀石·一/二/三阶`；2 件物资卡：`旧麻绳`、`封装电池`）及 1 张通用迷宫物资卡（`supply_1`）全部重绘为与原 `illustrations.png` 同画风、同紫灰石龛 + 右上暖灯斜光的满画油画。
   - 打包扩充至 `assets/ashen-labyrinth/interface/illustrations.png`（`1128×1088`，8 行 × 6 列，共 55 项图集帧；原前 27 张油画与 35 个既有帧坐标像素级零改动，并补充 `rope`/`battery` 别名）。
   - `assets/ashen-labyrinth/interface/craft-items.png` 保持原样不动，继续供合成工作台透明道具图标使用。
2. **M1 极简双弦微菱拱（唯一分界线）+ 去除类型旁冗余分割线 + 适当压缩下半文字区（扩大油画视窗）**：
   - 在 `card-rarity.png` 区域 `(1280, 1312, 256, 188)` 仅保留用户选定的 **M1 极简双弦微菱拱**（纤细锻铜双轨 + 中央几何折拱与一枚镂空棱形 + 极小铆钉端头，零卷草、零下半内框线），并按用户决定**移除类型小字两侧的 `── ○   ○ ──` 分割线**，让 M1 成为图文区唯一清爽分界；展开详细说明（`expanded`）时随 `titleDividerNode` 自动隐藏不遮挡长文本。
   - **用户实拍参考同源风化暗岩板底（无底部发光，告别纯黑与合成感）**：直接从用户提供的暗灰石板参考中无损提取并无缝去字修复的纯实绘石板肌理（细密暗粉岩纸纹 + 左下/右下自然岩壁暗影轮廓，按用户反馈**去掉底部中央发光**保持整面沉稳均匀），1:1 烘焙至 `card-vellum.png`、`card-stock.png` 与 `card-rarity.png` 纸底层；同时将上半油画槽精准收束在 M1 双弦微菱拱后方（`230 / 340 = 67.65%`，[card-illustration.effect](file:///c:/Users/Knock/Desktop/The%20end/assets/ashen-labyrinth/interface/card-illustration.effect) 在 M1 下沿 `y = 227` 干净溶出至零透明），避免上部暗色虚化层糊暗下半文字石板，完整呈现细密石纹。
   - 按用户反馈适当压缩下半文字区：将 M1 双弦微菱拱整体下移 20 逻辑像素（由卡面 `57.1%` 移至 `62.9%`，上半油画槽扩展至 `272 / 340 = 80.0%`，`rulesStart` 同步下移至 `0.71`），保持宽裕排版宽度（`w - 28`），收紧标题（`y = -66/340`，`20.5px`）、类型（`y = -84.5/340`，`11.4px`）、主效果（`y = -0.322h / -0.354h`，`14.5px`）与副规则（`y = -0.3955h`，`13.2px`）的纵向节奏，让上半油画获得更充裕的展示空间且无底部裁剪或拥挤。
   - `card-illustration.effect` 保留镜像柔影延伸 + 9-tap 高斯景深虚化与微弧形羽化溶出（上部 `80%` 无裁切完整呈现武器主体，虚化溶出区间微调至 `0.46→0.14` 与 `0.42→0.06` 贴合下移后的 M1 桥线），使油画自然滑过 M1 极简双弦微菱拱融入深墨文字区；`CardPresentation.ts`、`SupplyCardFace.ts` 与 Web 编辑页 `tools/card-editor/card-component.css` 1:1 对齐。
3. **M1 中央菱形 + 整卡外框呼吸发亮 · 局内前置条件触发指示（双端同步）**：
   - 在 `card-rarity.png` 闲置区 `(1280, 1504, 64, 64)`、`(1344, 1504, 64, 64)` 与 `(1408, 1504, 96, 96)` 分别烘焙两枚切面菱形晶石（`conditionUnmet` 暗冷铅灰暗槽 / `conditionReady` 沉灯暖金晶石与径向十字微芒）以及一枚 **9 宫格沉灯金辉呼吸光晕边框**（`readyBorderGlow`，32px 九宫格内边距），精确定位在 M1 中央菱形（`(128, 24.5) / (256, 188)`）与整卡古铜外框外缘。
   - 三态规则由领域层纯函数 `hasCardCondition`（`CardCatalog.ts`）与 `CombatRules.cardConditionState`（经 `SurvivalGame` / `GameReadModel` 暴露，同步 `CardViewModel.ts`）统一判定，涵盖全部 19 张条件触发牌：
     - `none`（无前置条件的普通/基础/物资牌）：M1 中央菱形保持 100% 镂空，外框无光晕。
     - `unmet`（有前置条件但尚未满足，含局外预览/奖励池/牌组查看默认态）：M1 菱形内嵌暗冷铅灰切面暗槽，外框保持沉稳古铜。
     - `ready`（局内满足触发条件且当前可打出）：M1 中央菱形点燃沉灯暖金晶石，**整卡古铜外框同步泛起暖金光泽并叠加九宫格沉灯金辉外圈呼吸脉动**（与中央菱形同频 `1.7s` 呼吸，由 `unmet → ready` 触发瞬间带 `0.28s` 弹性点亮与光晕爆闪；`reduced` 减动效模式保持静态高亮；若因体力不足等 `blocked` 则关闭边框呼吸光晕并将菱形降亮静态显示，避免误导）。
   - Web 卡牌工坊（`tools/card-editor/index.html`、`card-component.css`、`editor.js`）同步展示三态与呼吸金边（`.card-ready-aura`），无条件牌隐藏切换行且保持镂空，条件牌默认展示 `未触发 · 暗槽`，并在预览下方提供「前置条件：`未触发 · 暗槽` / `已就绪 · 沉灯金辉`」实时切换按钮；奖励池与 12 组模板页同步呈现条件牌暗槽。
4. **悬停 > `1.5s`「方案 2 · 轻分体素净小框」全文查看 × 彻底移除旧卡面翻面 × 战斗右键取消（2026-12-09 实装完成）**：
   - **彻底移除旧版卡面内翻面检视全文**：
     - 清理 `RewardSelection.ts` 右键翻面、`CardInteraction.ts` 0.45s 长按翻面、`BattlePilePanel.ts` 点击翻面、`SelectableCard.ts` 展开详情态，以及 `CardReader.ts` / `InventoryGrid.ts` 中冗余的卡面翻面「完整说明」按钮（侧栏阅读器已有独立正文区，且卡面不再出现黑底空卡与底部「收起说明」）。
     - 奖励界面（`RewardSelection.ts`）仍拦截右键防止误触左键选牌与浏览器右键菜单，提示语更新为「悬停超过 1.5 秒查看完整说明，左键选中后确认领取。」；抽/弃牌堆提示同步标注「悬停超过 1.5 秒查看完整说明」。
   - **悬停满 `1.5s` 弹出「方案 2 · 轻分体素净小框」（全界面统一、去装饰、尖塔极简风）**：
     - 领域展示层纯函数 `CardViewModel.ts` 的 `CardTooltipEntry`（`{ kind, title, meta?, status?, statusTone?, body }`，上限 4 块）对**所有卡牌**统一输出第 1 块「本卡全文主框」（含卡名、右上 `体力 · 类型` 或 `负重 · 物资`、实时 `前置条件：已就绪 / 未触发` 及包含迷宫副效果与实时攻击加成的完整规则正文），后续以同宽分体小框自动附带武器衍生牌预览（如 `菜刀 → 衍生牌 · 挥砍`、`盾矛 → 挥砍 / 棍击 / 刺击`）与词条释义（自动跳过无信息量的 `basic` 标签）。
     - 运行时 `assets/game/presentation/cards/CardHoverTooltip.ts` 内置 `CARD_TOOLTIP_DELAY = 1.5` 秒停留计时器（由 `GameDirector.update(dt)` 驱动 `tick(dt)`，切卡重置、移开/拖动/出牌/切屏立即取消，同卡刷新不重置计时）。视觉严格执行用户选定的**方案 2**：零雕花、零铆钉、零菱形、零发光边框，采用统一的哑光深石板圆角方框（`264px` 宽、`5px` 圆角、`RGB(28,27,34)` 底、单条克制 `1.15px` 低对比暗古铜外框、框间 `7px` 间隙、思源宋体清晰层级），避开父节点 `UIOpacity` 与 `Graphics` 淡入不同步问题，以满对比度 + `0.08s` 轻缩放定焦（`0.97 → 1.0`）立刻清晰呈现；锚定始终激活的 `CardPresentation.visualRoot`，默认贴靠卡片右侧并在近视口右缘自动左翻、避让 HUD。
   - **手牌悬停扶正抬升 + 战斗右键取消**：
     - `CardInteraction.pose` 在手牌悬停/选中时立即回正扇形倾角（`angle = -this.node.angle`）并抬升置顶（短时划过不弹全文框，不干扰快速出牌）。
     - `HandPresentation.ts` 在战斗手牌激活且无弹窗/三选一时捕获画布右键，一键**取消拖动或取消当前选中的攻击牌**（经 `UiActionRouter.ts` 的 `card-cancel` 动作无副作用清空 `ui.selectedCard`）。
5. **战斗抽牌（低明度雾白流光束 + 中段凝牌）× 结束回合弃牌（中段缩隐 + 暗烟灰流光束）× 抽空重洗回流 × 高帧率与牌头左斜惯性精修（2026-12-09 实装完成）**：
   - **纯数学弧线、中段缩隐/凝现、平滑缓动与可见区间牌头左斜旋转**（`assets/game/presentation/cards/CardMotionCurves.ts`，无引擎依赖、可单元测试）：
     - 提供 `handFanSlots`、`quadraticBezierPoint`、`quadraticBezierTangent`、`beamWindow`、`easeFlightProgress`（抽牌正弦缓出 `sin(t * PI / 2)` 消除旧 `cubicOut` 前 3 帧 130px/帧跳变；弃牌 `quadInOut`；重洗余弦缓动）、`cardMidpointVisibility`（抽牌前 `40%` 隐身由雾白光束领飞，中段起由 `0.04x` / `0` 透明度平滑凝现落位；弃牌前 `52%` 由 `1.0x` 缩隐至不可见，后半段交由暗烟灰流光束汇入弃牌堆）、`cardFlightAngle`（按用户要求在**可见区间内**执行向右拖曳的牌头左斜惯性：抽牌显形时牌头明显向左斜 `+34°` 逆时针并沿 smoothstep 平滑回正至手牌扇形角；弃牌离手向右拖走时从正位后仰至牌头左斜 `+34°` 同时在中点缩隐化入灰光进弃牌堆）、`drawArcPlan`（`0.075s` 交错、`0.48s` 上扬弧线）、`discardArcPlan`（自右向左 `0.052s` 交错、`0.42s` 平顺弧线）、`classifyEndTurnFate` 与 `shouldAnimateReshuffle`。
   - **高帧率手牌对象池、单时钟驱动与零三角化流光束**（`assets/game/presentation/GameDirector.ts`、`assets/game/presentation/cards/HandPresentation.ts`、`assets/game/presentation/cards/CardInteraction.ts`、`assets/game/presentation/cards/CardLightBeamLayer.ts`、`assets/game/presentation/effects/SceneAtmosphere.ts`、`assets/ashen-labyrinth/interface/card-illustration.effect`）：
     - `GameDirector.initialize()` 显式设置 `engine.frameRate = 120`，规避 Cocos Web 默配 60fps 节拍器在 `rAF` 轻微提前时掉 30fps 的问题并解锁高刷屏。
     - `HandPresentation.ts` 引入手牌对象池（`MAX_CARD_POOL = 10`）与 `CardInteraction.resetPose()`，弃牌回收复用而非每回合销毁重建，第 2 回合起抽牌 **0 次 `instantiate()`、0 次新建材质**；牌体与光束共享同一 `update(dt)` 单时钟（单帧步长上限 `33ms`，仅首回合冷实例化加 `40ms` GPU 稳帧缓冲），飞行隐藏阶段改用透明度与微缩替代中点反复切换 `node.active`，避免树重建卡顿并保留条件就绪呼吸动效。
     - `CardLightBeamLayer.ts` 挂载于 `Hand` 最底层（`siblingIndex = 0`），去除每帧凹多边形 earcut 三角化与 32 边圆细分，改用分层渐变圆头 `stroke()`、4 顶点菱形光头/微尘、12 边形涟漪环与复用 `Float32Array` / `Color` 缓冲；同步将背景微尘降频至 20Hz 矩形点（`SceneAtmosphere.ts`）并将卡画底部渐隐模糊由 17 采样精简为 9-tap 高斯采样（`card-illustration.effect`）。
     - 严格遵循低明度调色（无纯白过曝）：**抽牌**采用暗雾白（`RGB(206,204,210)` / 核 `RGB(228,226,224)`），**弃牌与重洗**采用暗烟灰（`RGB(118,116,126)` / 核 `RGB(158,156,164)`）；同步保留牌堆微弹反馈（`DeckStackGraphic.pulse`）、程序化纸牌音效（`GameAudio.ts`）、保留牌居中、临时武器牌化烬与减动效适配。
6. **指示性卡牌拖动 / 选牌指向箭头 × 敌方锁定准星（2026-12-09 实装完成）**：
   - **纯数学弧线与分段采样**（`assets/game/presentation/cards/CardTargetArrowMath.ts`，无引擎依赖、可单元测试）：
     - 以 `isTargetedCardEffect` 统一识别需要指定敌方目标的指示性卡牌（`effect.type === 'damage'`）；`targetArrowControlPoint` 从卡牌顶缘陡直上拱再折向目标点，形成尖塔式优雅弓形曲线；`sampleTargetArrow` 按弦长自适应生成 5–16 节向前流动的菱形分段节与切线对齐矛头（矛头前保留 `25px` 净空，小位移防除零），`clampReticleSize` 约束敌方四角锁定框尺度。
   - **单 DrawCall 暗黑锻铜 / 沉灯赤金箭头与锁定框**（`assets/game/presentation/cards/CardTargetArrowLayer.ts`、`assets/game/presentation/ui/TideBattleLayout.ts`、`assets/game/presentation/GameRenderer.ts`）：
     - 挂载于 `dragLayer` 内（拖动时置于牌下 `siblingIndex = 0`，避免压盖卡面且稳定浮于战场与敌方之上），全部采用纯凸 3/4 顶点菱形节、双凸刃矛头与四角折线框（零 earcut、复用 `Color` 缓冲，120fps 无 GC）。
     - **未锁定态**：风化羊皮古铜色（`RGB(212,198,174)` + 深黑曜石背衬），节段沿弧线平稳前推；**锁定存活敌人态**（单敌与双敌编队均精准复用 `TideBattleLayout.targetAt / targetWorldBox`）：箭头切为沉灯赤金高亮（`RGB(224,92,68)` / 核 `RGB(250,194,134)`），矛头轻脉动，并在被指敌方 `TargetBounds` 四角浮现微呼吸锻金锁定框（减动效模式下保持静态清晰）。
   - **拖动与点击双模式一致体验**（`assets/game/presentation/cards/CardInteraction.ts`、`HandPresentation.ts`、`UIEvents.ts`、`GameDirector.ts`）：
     - 拖动可打出的指示性卡牌越过 `9px` 阈值时，牌体不再随鼠标遮挡战场，而是抬升扶正悬停在原手牌上方，自牌顶射出指向箭头跟随光标；松手于目标敌人上立即打出（`onPointerCancel` 正确处理节点外松手派发 `dispatchCardDrop`），松手于空白处或右键即刻取消并回落手牌；非指示性卡牌（格挡、技能、装备、治疗等）维持原本随手拖入 `PlayArea` 释放的交互；点击选中指示性卡牌后由 `window` 捕获阶段 `pointermove` 驱动箭头，划过任意敌人/按钮/手牌均不卡顿。
7. **当前结算卡牌屏幕正中央展示 × 战斗动作队列联动（2026-12-09 实装完成）**：
   - 领域层战斗结算已重构为《杀戮尖塔》式显式动作队列与分阶段伤害管线（详见 `docs/designs/combat-action-queue.md` / `viking://~/resources/projects/the-end/designs/combat-action-queue.md`）；表现层由 `assets/game/presentation/cards/CardResolveShowcase.ts` 在出牌瞬间将卡牌平滑移至屏幕正中央 `(0, 46)` 扶正放大（`1.14x`）并点亮暗古铜/沉灯金柔晕，配合队列 `lastCombatEvents` 结算触发轻脉动，停留可读拍后按真实去向（`discard` 弧线左斜入弃牌堆 / `equipped` 飞入武器槽 / `exhausted` 化烬消散）退场并由 `HandPresentation` 完整复位 `Motion.UIOpacity` 归还对象池。
8. **战斗手牌统一捕获态悬停判定与对象池复用修复（2026-12-13 实装完成）**：
   - **根因**：Cocos `NodeEventProcessor._handleMouseMove` 在节点被停用回收到手牌对象池（`cardPool`）时不会重置内部 `previousMouseIn`，导致曾悬停后打出/弃置的复用卡再次抽入时被引擎跳过 `MOUSE_ENTER`；同时若鼠标在抽牌飞行或短暂锁定期间落到卡面上，`MOUSE_ENTER` 会因 `enabled() === false` 被丢弃且落地后不再重发；旧实现未在移开时恢复扇形叠放层级，且手牌重排滑过静止鼠标时不会重新触发悬停。
   - **方案**：战斗手牌改由 `HandPresentation` 统一执行权威悬停命中（`GameDirector` 捕获级 DOM `pointermove` 与 `Input.MOUSE_MOVE` 驱动 `updatePointerHover`，`CardInteraction` 开启 `externalHover: true` 并提供 `setExternalHover()`，不再依赖池化手牌节点的 Cocos `MOUSE_ENTER`/`MOUSE_LEAVE`）；纯函数 `CardMotionCurves.pickHoveredCardId` 基于 `HandCard` 基础扇形矩形（保留倾角旋转坐标）与已抬升 `Visual` 矩形做滞回防闪烁选卡，并在 `refresh`、`arrange`、抽牌落地、重排动画（`reflowRemaining`）、解锁及右键取消时实时同步悬停与纯净扇形层级（`syncFanOrder`）；同时将 `resolvingIds` 纳入不可交互条件；独立卡片预览场景（`CardDesignReview` 等非 `externalHover` 路径）同步补齐 `MOUSE_MOVE` 与解锁后自动恢复悬停。

### 2026-12-13 验证记录（技术 / 视觉 / 认可分列）

- **技术通过**：`npm run typecheck` 通过；`npm test` **244/244** 全部通过（含 `architecture.test.cjs` 无循环依赖门禁与新增 `tests/card-motion.test.cjs` 重叠扇形手牌选卡/滞回单测）；`npm run build:web` 构建成功（0 TypeScript / 资源错误）。
- **视觉观察 / 用户最终认可**：待用户在实机预览页 `http://127.0.0.1:7457/` 强刷新测试跨回合复用、连出牌、抽牌落地与手牌重排时的悬停浮动手感。

### 2026-12-09 验证记录（技术 / 视觉 / 认可分列）

- **技术通过**：`npm run typecheck` 通过；`npm test` 239/239 全部通过（含 `architecture.test.cjs` 无循环依赖门禁、`card-view-model.test.cjs`、`ui-actions.test.cjs`、`card-motion.test.cjs` 9 项、`card-targeting.test.cjs` 5 项及 `combat-action-queue.test.cjs` 4 项单测）；`npm run build:web` 构建成功（0 TypeScript / 资源错误）。
- **视觉观察**：前期已在 `1280×800` 实机核查方案 2 悬停 `1.5s` 全文框、无旧翻面及雾白抽牌/暗灰弃牌基础链路（0 控制台与网络错误）；本次动作队列与当前结算卡牌屏幕正中央展示在用户接管实机预览页后按用户指示直接构建上线，等待用户强刷新直测确认。
- **用户最终认可**：方案 2 悬停 `1.5s` 全文框、雾白抽牌/暗烟灰弃牌中段缩隐、高帧率优化、抽/弃牌头朝左倾转回正、指示性卡牌指向箭头及动作队列 + 居中结算卡牌展示均已按用户要求实装，最终观感与节奏待用户实机确认。

## 2026-12-06 · 焦土迷宫「短垂帘 × 沉灯全画虚化分界」12 组基础模板实装

### 已确认的视觉与信息架构

- **4 类型 × 3 稀有度 = 12 组基础模板（严格双编码：全品级统一原图古铜外框，仅用垂帘颜色区分稀有度 × 垂帘造型区分类型）**：
  - **外框全品级统一**：全部 12 组统一使用设定原图提取的同一套手绘暖古铜金属双框（含四角内凹四分之一圆弧雕花 `R = 21.4`），**不按稀有度换框、不变色、不加额外装饰**。
  - **垂帘颜色区分 3 档稀有度（+ 类型小字微弱呼应）**：
    - **普通 `common`**：4 种造型垂帘统一**哑光烟灰铁布**（类型小字 `#aba39a`）。
    - **稀有 `rare`**：4 种造型垂帘统一**哑光雾青蓝布**（类型小字 `#96b8ce`）。
    - **罕见 `scarce`**：4 种造型垂帘统一**沉灯古金布**（类型小字 `#d6ba78`）。
  - **左上四类短垂帘造型专门区分卡牌类型（统一收束在标题上方，不侵入文案区）**：
    - 攻击：结布双尾帘
    - 技能：圆弧垂帘
    - 武器：短燕尾战旗帘（带稀有度金属卡扣条与燕尾滚边）
    - 物资：短束带布签（带稀有度金属束腰扣与弧形滚边）
    - 布面不叠印竖排文字，全部颜色随三档稀有度联动。
- **左上统一原图厚涂沉灯火 / 物资古铜环 + 可爱圆粗数字**：
  - 全部战斗牌统一复用同一枚原图油画感沉灯火 + 尖峰锻铁托座（体力不足时切换熄灰冷岩焰），物资牌统一左上角古铜圆环负重章；徽章中心压在 `y = +136/340`，无缝叠压在垂帘顶部（无空隙）。
  - 费用与负重数字统一采用 Windows DirectWrite 可命中的真圆粗体（`"Arial Rounded MT", "Arial Rounded MT Bold", "Comic Sans MS", sans-serif` + `isBold = true`）配 `2.0px` 深色描边与微阴影。
- **卡图下延光学虚化无缝融合 + 左上垂帘环境暗角 + 深墨炭底**：
  - `CardPresentation.ts` 与 `SupplyCardFace.ts` 将卡图槽位下延至 `h × 246/340`（`y = +44`，底沿贴齐 `y = -70.5` 的类型分界线），水平取景匹配 v7 文档（`keepX >= 0.77`、`panRight ~ 0.044` 右移避开左垂帘）。
  - `card-illustration.effect` 补充左上垂帘径向环境暗角 `drapeShade`（复刻预览稿 `drapeShadow`），并将有效画面映射在上部 `86%`，底部经 17 采样双环高斯光学虚化与连续暗化溶出（`shadow` + `bottomAlpha`）平滑融入深墨底；卡名采用柔和深暗投影与 `0.6px` 极细收边。
  - `card-paper.effect` 与 `card-vellum.png` 左右半区统一为与 v7 文档像素一致的深墨炭底（分界处约 `RGB(15,13,19)`、下方规则区约 `RGB(24,21,28)`，实机 WebGL 实测 `RGB(23,19,27)`，消除紫灰泛白）；`titleDivider` 采用 `1.5px` 极细古铜线与 `8:1` 等比正圆空心环（`ringOffset = 31`）。
  - 战斗牌双行规则（如 `造成 2 点伤害 / 施加 2 蚀血`）统一使用可读暖象牙色（`#e2dad0` / `#dad2c8`）紧凑双行排布，仅物资牌保留小号暗灰风味说明。
- **全量 79 张卡图绑定、桌面视口校正与卡牌 Web 编辑页同步**：
  - `CardPresentation.ts` 接入 `craftArt`（`craft-items.plist`）并补齐 11 个别名映射到实机图集，`HandCard.prefab`、`RewardCard.prefab`、`SelectableCard.prefab` 与 `SupplyBagPopup.prefab` 全部绑定完毕，79/79 张卡牌零缺图；透明道具抠图（`craft-items.png`）尺寸收束至 `0.64w` 并恢复 `card-vellum.png` 上半区柔和暗紫舞台光晕，避开右上角「可作为合成材料」标签；`cash`（`遗落旧币`）`frameType` 统一为 `supply`。
  - `WebViewport.ts` 与 `build-templates/web-desktop/index.ejs` 移除 `#GameDiv` 的 `width/height !important` 与 `cc_exact_fit_screen`，由 `body` flex 居中并交由引擎 `screen.windowSize` 按严格 8:5（16:10）整数同步 `#GameDiv` 与 WebGL 缓冲，在 `1280×800`、`1600×700`、`900×900`（`DPR = 1.25`）下实测零拉伸且首点一次命中。
  - 卡牌 Web 编辑页（`tools/card-editor/index.html`、`card-component.css`、`editor.css`、`editor.js`、`tools/card-editor-server.cjs`）同步接入游戏原生 `card-rarity.png`、`card-vellum.png`、`craft-items.png` 与 `card-back.png`，新增「12 组模板」页（3×4 实时矩阵 + 卡背）、主预览下方 12 组快速试穿条，并向全部普通卡与物资卡开放「稀有度（颜色）」属性编辑。
- **垂帘卡背**：`assets/ashen-labyrinth/interface/card-back.png`（`170×256`）实装对开暗帷幕与中央微光沉灯火样式。

### 原生实现与贴图路径

- 核心与内容：`assets/game/core/content/CardCatalog.ts`、`assets/game/core/systems/RewardRules.ts`、`assets/resources/data/cards.json`
- 卡面与表现：`assets/game/presentation/cards/CardViewModel.ts`、`assets/game/presentation/cards/CardPresentation.ts`、`assets/game/presentation/cards/SupplyCardFace.ts`、`assets/game/presentation/ui/RecipeCardView.ts`、`assets/game/presentation/platform/WebViewport.ts`
- 着色器与主题：`assets/ashen-labyrinth/interface/card-illustration.effect`、`assets/ashen-labyrinth/interface/card-paper.effect`、`assets/config/presentation/theme.json`
- 原生贴图（严格保留既有 `.plist` 尺寸与 `.meta` UUID；`stamina-seal.png` 未改动以保护 `BattleScreen.prefab` 体力仪表）：
  - `assets/ashen-labyrinth/interface/card-rarity.png`（`2048×1600`：3 档古铜双框与暗纸底 + 12 枚 4×3 短垂帘 + 原图可出/熄灰沉灯火 + 物资古铜圆环 + 加宽留白空心环细线分界）
  - `assets/ashen-labyrinth/interface/card-stock.png`（`1920×600`）、`assets/ashen-labyrinth/interface/card-vellum.png`（`768×600`）、`assets/ashen-labyrinth/interface/weight-mark.png`（`256×256`）、`assets/ashen-labyrinth/interface/card-back.png`（`170×256`）

### 2026-12-06 验证记录（技术 / 视觉 / 认可分列）

- **技术通过**：`npm run typecheck` 通过；`npm run check:architecture` 通过（128 files / 324 edges / 0 failures）；`npm test` 218/218 全部通过；`npm run build:web` 18 秒构建成功（着色器 `effect.bin` 编译成功，0 TypeScript / 资源错误）；实机预览 `http://127.0.0.1:7457/?v=11` 零控制台与网络错误（50/50 请求成功）。
- **视觉观察**：实机战斗手牌（`投石`、`护住要害`）核查确认：4 类短垂帘收束在标题上方并与顶徽章无缝贴合、全部战斗牌统一原图厚涂沉灯火与可爱圆粗数字、`○ 攻击 ○` / `○ 技能 ○` 两侧空心环间距对称无拥挤、插画经双环下虚化平滑溶入统一暗烟熏纸底（无标题黑条与亮度断层）且保持完整构图比例、垂帘卡背正常生效、桌面 16:10 零拉伸零点击偏移。
- **用户最终认可**：基础设计方向与 12 组模板及排版过渡修正已按用户指示实装，待用户强刷新实机试玩最终确认。

---

## 2026-12-05 · 焦土迷宫「沉灯全画 × 哑光竖签」历史实装记录

### 已确认的视觉与信息架构

- **三档稀有度（低 → 高）**：由原四档精简为 `普通 (common)`、`稀有 (rare)`、`罕见 (scarce)`；原 11 张史诗并入稀有，原 3 张传说（`dragon_blood`、`dragon_slayer`、`ration_voucher`）并入罕见。
- **基底与外框**：哑光暗灰紫黑曜石卡底（`#221d2b` → `#16131c` → `#131119`，贴合 `illustrations.png` 阴影色域），外缘为全品级统一的**圆角暖古铜外框 + 45° 内切角古铜内微线**（去四边凸铆钉，无封闭肖像框，无写实 3D 金属噪点）。
- **全幅原画与明暗渐隐**：上半约 66%（`220 × 224`）使用实机 `illustrations.png`（或透明物资插画），经 `card-illustration.effect` 完成无变形水平 `object-fit: cover` 裁剪、顶部圆角遮罩与底部自然透明渐隐，与暗色阅读区无缝衔接。
- **能量徽标（左上）与负重环（右上）**：
  - 战斗牌左上角采用用户选定的**沉灯余火**（细长 S 曲线暗烟褐火身、底部暖焰心、锻铁**尖峰月牙托座**），配经典衬线数字（`Georgia`）。全品级 100% 统一暖烬色，绝不按稀有度变色以免误导低费/高费；仅体力不足/不可打出时切换为**熄灰冷岩焰**。
  - 物资牌右上角采用统一的大号哑光双环古铜负重章与衬线负重数字。
- **双编码哑光二维竖签（无图标、无星星）**：紧贴能量托座（战斗牌左上）或负重章（物资牌右上）下方，以**底部轮廓 + 竖排思源宋体两字类型文字**区分牌型，以**三档低饱和哑光金属色**区分稀有度：
  - **攻击**：锐锋尖尾签 + 竖排「攻击」
  - **技能**：切角平底签 + 竖排「技能」
  - **武器 / 能力**：双柱拱口签 + 竖排「武器」或「能力」（运行时动态文本）
  - **物资**：内凹票孔签 + 竖排「物资」
  - **稀有度配色**：普通＝哑光烟灰铁 · 稀有＝哑光氧化雾灰青 · 罕见＝哑光沉灯暗金（稀有与罕见附极细内嵌轮廓线）。
- **中部排版减负与分割线**：彻底移除卡名下方的冗余类型/稀有度副标题行；卡面中下部采用经典**思源宋体**（`"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif`），按「居中标题 → 极细渐变古铜水平分割线 → 效果正文（或物资价值） → 补充/风味说明」排布；长按展开详情时隐藏竖签与分割线，保持可滚动全文可读。

### 原生实现与贴图路径

- 核心与内容：`assets/game/core/content/CardCatalog.ts`、`assets/game/core/systems/RewardRules.ts`、`assets/resources/data/cards.json`
- 卡面与表现：`assets/game/presentation/cards/CardViewModel.ts`、`assets/game/presentation/cards/CardPresentation.ts`、`assets/game/presentation/cards/SupplyCardFace.ts`、`assets/game/presentation/ui/RecipeCardView.ts`
- 着色器与主题：`assets/ashen-labyrinth/interface/card-illustration.effect`、`assets/config/presentation/theme.json`
- 原生贴图（严格保留既有 `.plist` 尺寸与 `.meta` UUID；`stamina-seal.png` 未改动以保护 `BattleScreen.prefab` 体力仪表）：
  - `assets/ashen-labyrinth/interface/card-rarity.png`（`2048×1600`：第 0/1/3 列存放统一古铜双框与暗黑曜石底，闲置的第 2 列 `x=1024..1536` 紧凑打包 12 枚竖签 + 可出/熄灰余火 + 古铜负重章 + 渐变水平分割线，运行时由 `CardPresentation` 切片并按纹理 `WeakMap` 缓存）
  - `assets/ashen-labyrinth/interface/card-stock.png`（`1920×600`）、`assets/ashen-labyrinth/interface/card-vellum.png`（`768×600`）、`assets/ashen-labyrinth/interface/weight-mark.png`（`256×256`）
- 网页工坊同步：`tools/card-editor/editor.js`、`tools/card-editor/card-component.css`

### 2026-12-05 验证记录（技术 / 视觉 / 认可分列）

- **技术通过**：`npm run typecheck` 通过；`npm run check:architecture` 通过（128 files / 324 edges / 0 failures）；`npm test` 218/218 全部通过；`npm run build:web` 构建成功（0 TypeScript / 资源错误）；实机预览 `http://127.0.0.1:7457/` 零控制台与网络错误。
- **视觉观察**：在 `1440×900` 实机浏览器检查战斗扇形手牌（可出与体力不足熄灰态）、物资奖励卡（`旧麻绳`）及本局牌组全尺寸卡面（`本局战斗牌` 10 张），确认圆角古铜双框、尖峰托座沉灯余火、哑光竖排文字竖签、思源宋体标题与渐变分割线均居中清晰、无遮挡无裁切，且左下角 `StaminaSeal` 仪表完好。
- **用户最终认可**：卡面设计要素（边框、竖签、宋体分割线及指定余火造型）已由用户在预览阶段选定；实机构建观感待用户试玩最终确认，全新卡背设计尚未定稿。

---

## 2026-12-04 · 焦土迷宫卡面评审草案（历史记录）

《The end》 · 视觉草案，三张卡的说明区背景已按玩家反馈统一并提亮，整体卡面待评阅。

参考《杀戮尖塔》的费用位置和类型层级，以及《炉石传说》的插画占比与边框材质。插画铺满上半张卡，牌名排在插画下沿，规则区使用深色底。战斗牌左上角显示体力，物资牌右上角用砝码显示负重，传说样卡采用细金边。

「投石」「护住要害」「封章补给券」的说明区共用亮度更高的暖灰渐变底和纸纹。渐变基色从 `#544B48` 过渡到 `#403B3C`。攻击、格挡和物资的类型标签及关键数字分别用暖橙、冷青和暖金。

当前设计稿为 `output/card-ui-draft/preview-v6.png`，1380×790，三张卡的稿件显示尺寸均为 300×446。像素检查确认三张卡的说明区空白区域取样一致。将来接入游戏涉及 `assets/game/presentation/cards/CardPresentation.ts`、`assets/game/presentation/cards/SupplyCardFace.ts` 和现有卡牌预制件。

[卡面设计稿](viking://user/default/resources/projects/the-end/designs/ui/card-face-draft/revision-6/preview-v6.png)

---

## 2026-11-14 · 初版基础组件规范（教学兼容参考）

### 视觉与信息

采用纸色、细灰棕线、灰橄榄与淡棕物品插画。主文字 #454238，次文字 #626650，风险文字 #8c5547；在纸色 #f2eadb 上的对比度分别约 8.41、4.97、5.01。面板边缘变化是固定几何，不在每帧随机生成。

卡牌按费用和资源单位、名称、类型、物品插画、关键词、关键效果、补充说明、状态及负重组织。卡面按固定字号保留简短信息，完整说明通过展开阅读；长名称保留全称，正面明确显示省略号，不靠持续缩字号填满。

费用数值与资源名独立。正式参考显示体力；兼容教学配置显示物资。非战斗卡不显示费用徽标；可配置但未填写的费用显示破折号并在完整说明中注明待配置，不显示为 0。

十种插画为攻击、躲避、刀具、强化躲避、修复、重击、挥砍、现金、绳子和电池。由内置 image_gen 生成，提示词和来源见同目录 JSON。图集工具只读取像素并输出切片元数据，不修改原图像素。

### 状态与交互

| 状态 | 表现与行为 |
| --- | --- |
| 普通 | 纸色、稳定细线，效果与负重可直接读取。 |
| 悬停 | 暖土黄边线，轻抬 12，缩放 1.025；减少动态效果时保留颜色反馈。 |
| 选中 | 较暖纸色和额外细边线，状态文字明确标注，不只靠颜色区分。 |
| 战斗内不可用 | 显示具体原因和风险色，插画降强调；正文仍保持可读。 |
| 完整说明 | 长按 0.45 秒展开，不触发出牌；说明可滚动，底部可收起。 |
| 小尺寸手牌阅读 | 保持原手牌占位，临时放大至标准卡面并摆正，放到本容器前层，避免斜着读小字。 |
| 拖动取消 | 目标未接收时回到原父节点、位置与角度；不改游戏状态。 |

### 组件结构

- `CardPresentation`：绑定显示模型、费用单位、关键词、状态、说明和原生动画。
- `CardInteraction`：悬停、长按、拖动、回弹，只发界面意图。
- `CardViewModel`：Cocos 与网页编辑器共用的语义模型，包含教学兼容适配和正式参考适配。
- `PaperPanel`：固定纸边几何与颜色，独立于规则。
- `HandPresentation`：手牌容器与排列，向交互组件提供上下文。
- `CardDesignReview`：独立的状态、长文本和十张参考卡预览，未调用游戏命令。

两份原生资源 `assets/prefabs/cards/HandCard.prefab`、`RewardCard.prefab` 复用这套组件。Motion 层由 AnimationClip 驱动，Visual 层由交互反馈驱动，避免悬停与打出动画争用同一个变换。

主要源码在 `assets/game/presentation/cards/`；主题在 `assets/resources/ui/theme.json`；图集在其 cards 子目录；正式参考在 `assets/resources/ui/card-reference.json`。

### 查看与边界

原生场景：`assets/CardDesignReview.scene`。运行 `npm run ui` 后打开 http://127.0.0.1:7462/；重新构建用 `npm run build:ui`。场景支持切换十种卡、展开说明和长文本检查。该页的控制按钮是原先评审工具；按钮组件另在 ButtonDesignReview.scene 中逐件设计，见 button-component.md。

当前手牌、奖励容器保持原有外部占位，角色造型与大小不因卡牌设计改变。其余 UI 组件按次序设计，现有 HUD、地图、背包等外观尚未统一。正式版运行规则、材料玩法与遗物/配方也尚未因展示参考而启用。

验证记录见 `docs/refactor-verification.json`。评审图位于本目录的 card-states.png、card-details.png；原始截图来自 Cocos 实际播放。
