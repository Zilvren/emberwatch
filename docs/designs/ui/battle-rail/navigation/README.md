# The end · 战斗右上角四个控件

2026-12-31 · 地表战斗界面。牌组 E3、背包地图与齿轮 T2 已接入。

用户明确这轮关注图标本身，设置改为齿轮。牌组、物资背包、地图与设置需要和能量球、抽牌堆、弃牌堆同屏比较。正式地表战斗选定 [B2 青石顶板](../README.md)。以下历史图标选择使用 B3 作为固定的评审底板，沿用相同图标框、点击区、计数和布局。透明度不作为本轮变量。能量颜色可由职业区分，观察重点为受光、色块、轮廓与收边。

[四组实机对照](../../../../../output/designs/ui/battle-rail/navigation/contact.png) 的第一行截自已有战斗控件。0 保留当前图标和双滑杆。三个候选均改用八齿和镂空圆心。

| 版本 | 画法 | 实机观察 |
| --- | --- | --- |
| A 月光手绘 | 手绘图集的前三格加独立银色齿轮 | 蓝灰色布包在深色树冠前偏暗。 |
| B 皮革与钢 | 暖皮、羊皮纸、钢齿。牌组使用抽牌堆的青石与剑，背包有弧形金边 | 背包和地图的材质差别明显。 |
| C 青石与金 | 与 B 共用轮廓。包盖、卷轴边缘和齿轮内圈增加青石色 | 色彩更接近牌堆。需要同时检查齿轮的视觉重量。 |

源文件在 `docs/designs/ui/battle-rail/navigation/`。插画程序读取 `art-source/ashen-labyrinth/interface/pile-swords.svg` 与 `pile-bluestone.svg`。评审服务复用 Web Desktop 战斗界面，通过 `rail.js` 和 `sprites.js` 替换四个按钮的 SpriteFrame，保留原生交互和内存试打进度。未变更正式界面、地图、工坊、存档或规则。

## 牌组图标 · E3 已接入

2026-12-31。用户选择 E3 手绘加大剑。E0 保留旧版 T2，E1 直接按原画比例排列，E2 与 E3 共用相同的三张牌位置，E3 将前牌换为放大剑。前后牌按各自原比例摆放，保留海青笔触、暖象牙厚边、黑色轮廓和投影。背包、地图与哑光齿轮沿用 T2。

[实机对照](../../../../../output/designs/ui/battle-rail/navigation/painted/compare.png) · [手绘竖牌](../../../../../output/designs/ui/battle-rail/navigation/painted/sword-face.png) · [加大剑](../../../../../output/designs/ui/battle-rail/navigation/painted/sword-face-bold.png) · [生成提示词](../../../../../output/designs/ui/battle-rail/navigation/painted/prompt.txt)

单牌由内置 imagegen 参照用户给出的原画生成。复现时从归档的 `painted/` 取回两张竖牌放入对应的输出目录。使用导航评审服务，运行 `node output/designs/ui/battle-rail/navigation/deck-check.cjs --painted`，访问 `/painted-deck.html`。按 0 至 3 对照。正式图集制作见[导航母稿](../../top-icons/README.md)。

## 历史试稿 · T2 与 D 系列

2026-12-31。用户选定 T2。以 H0 为参照，T1、T2、T3 对前三枚图标分别加高 20%、40%、60%，齿轮和图标宽度不变。T 系列[实机对照](../../../../../output/designs/ui/battle-rail/navigation/tall/detail.png)使用 B3 试配底板。当时正式游戏保留原渐隐背景。运行 `capture.cjs --tall`，访问 `/tall.html`。

用户指出 T2 牌组中的剑有拉伸感。保留背包、地图、齿轮，使用原生牌堆的剑形重新构图。D0 是已接入的 T2，D1 前牌居中，D2 向左展开，D3 错位叠放。三张牌分别定位，剑的朝向不受整张牌纵向比例影响。以实际 Web Desktop 导出运行导航评审服务后，执行 `node output/designs/ui/battle-rail/navigation/deck-check.cjs`，访问 `/deck.html`。牌组数量与图标分区已单独修复。[图标对照](../../../../../output/designs/ui/battle-rail/navigation/deck/compare.png)与[交互检查](../../../../../output/designs/ui/battle-rail/navigation/deck/checks.json)保存于本轮档案。

## 宽剑、皮包、卷轴与哑光齿轮

2026-12-31。用户指定上传图的画法与轮廓方向，要求减轻扁平感、减弱齿轮反光并去掉底部金边。此处记录地表界面对照，此轮 H 系列未替换正式游戏。上一轮只加宽旧图的试配不作为造型依据。

- 早期 [F 系列](../../../../../output/designs/ui/battle-rail/navigation/width/detail.png) 只变更 P1 的显示宽度。曾以为新图应该排除。用户重新贴图后明确了方向，改用 [用户提供的图集](../../../../../output/designs/ui/battle-rail/navigation/shape/selected-objects.png)。以实际上传的 PNG 为准。未采用旧的细剑、窄包和薄卷边来代替。
- [R 系列](../../../../../output/designs/ui/battle-rail/navigation/rounded/detail.png) 比较这张图的原始比例与黑边。R0 保留图上自带轮廓，R1、R2、R3 加黑边并分别显示为 100%、94%、88%。R 系列的亮面齿轮仅作原始对照。
- [H 系列](../../../../../output/designs/ui/battle-rail/navigation/height/detail.png) 在 R1 上换用[无金边哑光齿轮](../../../../../output/designs/ui/battle-rail/navigation/height/pewter-gear.png)。使用内置 imagegen 参考用户提供图的右下格重画，[齿轮提示词](../../../../../output/designs/ui/battle-rail/navigation/height/prompt.txt) 另存。保持四个按钮、图标宽度、外描边、数字与背景不变。剑牌、背包、地图仅调整显示高度。

| 试配 | 剑牌 | 背包与地图 | 齿轮 |
| --- | --- | --- | --- |
| H0 | 原比例 | 原比例 | 哑光原尺寸 |
| H1 | +3% | +5% | 同 H0 |
| H2 | +6% | +10% | 同 H0 |
| H3 | +9% | +15% | 同 H0 |

图集区域和高度参数在 `navigation/rounded.js`。生成对照时先按下方复现步骤启动导航服务，再运行 `node output/designs/ui/battle-rail/navigation/capture.cjs --height`，访问 `/height.html?view=detail`。数字键 0 至 3 原地切换。R、F 评审分别使用 `--rounded` 和 `--width`。本机的 `shape/selected-objects.png` 对应归档的 `rounded/selected-objects.png`。

[实机记录](../../../../../output/designs/ui/battle-rail/navigation/height/checks.json) 和[截图变化范围](../../../../../output/designs/ui/battle-rail/navigation/height/comparison.json) 使用风过花坡、林间空地，另有 844 × 390 横屏模拟。H0 对照 R1 时，右上角只有齿轮区域改变。H1 至 H3 对照 H0 时，齿轮区域像素不变。桌面 32 次悬停和 H2 设置入口已核查，未进行手机真机验收。

## 第一轮复现与证据

1. 按上级 README 准备 Web Desktop 导出，执行 `node tools/stage-art-review.cjs`。依赖上级的 `blue-lintel.png` 和本目录下的 [moonlit-objects.png](../../../../../output/designs/ui/battle-rail/navigation/moonlit-objects.png)。后者由内置 imagegen 生成，[提示词](../../../../../output/designs/ui/battle-rail/navigation/prompt.txt) 随图归档，旧滑杆所在的第四格未用于任何候选。
2. 从项目根目录执行 `node output/designs/ui/battle-rail/serve.cjs --navigation`，再用另一终端执行 `node output/designs/ui/battle-rail/navigation/capture.cjs`。从 `navigation/origin.txt` 进入对照。点任一行对应背景的画面进入试打，按 0、A、B、C 切换。URL 中的 `icons` 也接受按牌组、背包、地图、设置排列的四个代号。
3. [实机记录](../../../../../output/designs/ui/battle-rail/navigation/checks.json) 覆盖风过花坡、林间空地和 844 × 390 横屏模拟共 12 张整屏，检查桌面 32 次悬停，并分别点击牌组、物资背包、地图、设置入口。横屏模拟未覆盖手机真机。

## P1 海青与栗棕 · 黑描边

2026-12-31。仅针对用户指定的 P1 预览。基于 1440 × 900 评审画面，K0 保留原稿，K1、K2、K3 分别增加约 0.75、1.25、1.75 像素的黑色外轮廓。未替换正式图集，未改变位置、牌组数量、配色或交互范围。

`navigation/outline.js` 从图标外围查找半透明边界，在原精灵下方增加独立黑色轮廓层。轮廓预留额外空间，避开齿轮中心等封闭空洞。以上述导航服务运行 `node output/designs/ui/battle-rail/navigation/capture.cjs --outline`，访问 `/outline.html?view=detail`。点图进入战斗，按 0 至 3 原地比较。

[图标放大](../../../../../output/designs/ui/battle-rail/navigation/outline/samples.png) · [放大与实机](../../../../../output/designs/ui/battle-rail/navigation/outline/detail.png) · [两处地表](../../../../../output/designs/ui/battle-rail/navigation/outline/contact.png) · [交互核验](../../../../../output/designs/ui/battle-rail/navigation/outline/checks.json) · [像素核验](../../../../../output/designs/ui/battle-rail/navigation/outline/comparison.json)

风过花坡和林间空地的 K0 顶栏局部截图与上轮 P1 相同。三档新增线宽均逐级递增，齿轮中心半径 5.25 像素内无变化，右上角读数和背景在图标范围外无变化。另检查 844 × 390 横屏模拟、四档悬停和 K2 设置入口。

## A 版配色试稿

2026-12-31。用户澄清要换配色。上轮同色饱和度对照只留档，不视为选稿。保持 A 版轮廓、笔触、银齿轮的结构和 B3 评审布局。原稿 P0 与三套新配色在地表战斗独立试配，尚未替换正式资源。

| 版本 | 牌组与背包 | 地图与齿轮 |
| --- | --- | --- |
| P1 海青与栗棕 | 海青剑牌、栗色皮包、海青卷毯 | 暖纸蓝山、银钢齿轮 |
| P2 绯红与象牙 | 绯红剑牌、酒红包、象牙卷毯 | 象牙纸紫山、浅金齿轮 |
| P3 松绿与蜜金 | 松绿剑牌、松绿包、蜜金卷毯 | 米色纸绿山、浅青银齿轮 |

[放大配色](../../../../../output/designs/ui/battle-rail/navigation/palettes/samples.png) · [图标与实机对照](../../../../../output/designs/ui/battle-rail/navigation/palettes/detail.png) · [两个地表场景](../../../../../output/designs/ui/battle-rail/navigation/palettes/contact.png) · [检查记录](../../../../../output/designs/ui/battle-rail/navigation/palettes/checks.json)

色值在 `navigation/palettes.js`，评审着色器分开处理剑牌底色、包体、卷毯、纸张、山形与金属。保留原图透明轮廓，未改动图集和存档。运行上面的导航评审服务，再运行 `node output/designs/ui/battle-rail/navigation/capture.cjs --palettes`，访问 `/palettes.html?view=detail`。试打中按 0 至 3 切换。

## 旧试稿 · A 版饱和度

2026-12-31。用户选用 A 月光手绘作为基础，保留银色齿轮。A0 是原稿，A1、A2、A3 的饱和度分别比原稿提高 25%、50%、75%。三档由 `navigation/sprites.js` 的 `saturationBoost` 提供，只对四个候选精灵设置饱和度，未改变亮度参数、底板、牌组数量、尺寸或其他控件。正式图集保持不变。

- [插画放大和林间实机](../../../../../output/designs/ui/battle-rail/navigation/saturation/detail.png) · [两个地表场景](../../../../../output/designs/ui/battle-rail/navigation/saturation/contact.png) · [检查记录](../../../../../output/designs/ui/battle-rail/navigation/saturation/checks.json)
- 使用上述导航评审服务，另开终端运行 `node output/designs/ui/battle-rail/navigation/capture.cjs --saturation`，在本机服务根地址后加 `/saturation.html`。点图进入试打，按 0、1、2、3 切换。放大图与战斗界面共用同一份绘制结果。
- 风过花坡和林间空地的 A0 右上角截图均与上一轮 A 完全一致。三档与 A0 的右上角对照图逐像素比较，差异均位于四个图标范围内。检查两种场景下四档全部入口的悬停及 A2 设置入口，另做 844 × 390 横屏模拟。

归档路径为 `viking://~/resources/projects/the-end/designs/ui/battle-rail/navigation/`。
