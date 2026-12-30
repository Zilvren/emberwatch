# The end · A／R3 四面骰模型

## 2026-12-29 · 现行浅金骰身与展开 02 中亮

正式图集由 `node tools/author-magician-readout.cjs` 生成。卡牌从起始遗物图集中复用同花色骰身，分隔层保留细线、投影和条件发光。旧的两个烘焙命令也调用共用生成入口。以下历史记录仅供造型与制作过程追溯。

## 2026-12-21 · P5 顶光减弱（本轮试配）

用户提出原稿顶光过亮。`studio.js` 新增独立顶光强度 `topLight`，调整来自上方主光、上方反射和相关棱边高光的照明分量。四档系数为 1、0.92、0.84、0.76，当前试用 02（0.84）。原光色、铜面材质和 03 深刻花色的几何共用同一套渲染配置。常态和前置满足时的铜面照明一致，花色局部发光继续使用 02 标准光宽。

[四档顶光逐级对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/top-light-compare.png) · [现行五种骰面效果](../../../../../../output/designs/ui/hand-hd/d4/solid/light/top-light-faces.png)

以同一 P5 红桃的原图高亮像素进行采样，02 的上方高亮区平均亮度由 181.38 降至 160.60（约下降 11.45%），原暗部的平均亮度变化约 -1.34 个通道亮度单位。顶光系数变化与最终像素亮度变化属于不同指标。

原生图集五个常态骰面高亮采样区平均降低约 19 个亮度单位，无花色两种状态一致。已同步 Web Desktop 预览，核对常态梅花、触发黑桃及实际手牌组件在十张卡缩小时的显示。[常态单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/top-light-normal-game-card.png) · [触发单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/top-light-ready-game-card.png) · [小窗口手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/top-light-small-hand.png)。用户视觉确认待定。

## 2026-12-21 · 花色实心凹刻（已选 03）

用户选定 03 深刻实心。保持原 B1 符号的闭合轮廓，生成带有符号内外方向的距离字段。`mesh.js` 将轮廓内部完整下凹，并在边沿形成实际斜切内壁。01 浅刻、02 标准、03 深刻的槽底深度依次为 0.026、0.039、0.052，槽底氧化参数依次为 0.63、0.77、0.88。游戏及模型预览默认 03，原 00 镂空作为评审对照。四面花色使用相同凹刻工艺，个人前置满足时当前正面完整的实心花色亮起暖白光。铜面继续采用相同常态曝光。

[原镂空与三档实心对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-compare.png) · [五种骰面常态及触发](../../../../../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-faces.png)

实心刻面发光时保留轻微的原有金属颗粒，以表达下凹的材质。网格实测红桃中心在三档实心中分别下凹 0.026、0.039、0.052，四种有花色的模型各面均存在凹刻。03 原生图集八个花色状态单元更新，两个无花色单元及物资铜线通过像素核对。原 00 镂空在上轮重新烘焙时仅两个像素存在最大通道差 1 的渲染舍入误差。当前 03 图集与 Web Desktop 预览一致，已核对实际梅花常态、黑桃触发及十张卡缩小样本。[常态单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/solid-normal-game-card.png) · [触发单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/solid-ready-game-card.png) · [小窗口手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/solid-small-hand.png)。八张有花色 GLB 模型及高清母版已更新。03 深刻方案已由用户选择。

## 2026-12-21 · P5 常态铜面与局部发光（本轮试配）

用户确认 P5 角度，反馈触发时整体骰面过亮导致花色辨识下降。常态、触发均使用 00 原稿铜面曝光，暖白光集中在当前正面花色凹槽和邻近槽壁。`studio.js` 将默认 `bronzeLift` 设为 0，移除跟随触发全局增加的棱边亮度，发光仅取决于刻纹距离及光宽。新光宽 01、02、03 对应 0.040、0.050、0.058，试用 02。凹槽邻近反光的影响范围收至光宽加 0.014。

[原常态、旧触发与三档局部发光对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-compare.png) · [P5 五种骰面常态与触发](../../../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-faces.png)

用同一 P5 红桃模型采样不透明像素，按最大颜色通道变化超过 1 计数，旧整面高亮触发涉及约 96.83% 的骰面像素，02 局部发光涉及约 16.23%，差异集中于红桃刻印。模型预览可切换三档光宽。

原生图集像素核对确认五个常态单元、无花色的两个状态及物资铜线与上轮逐像素一致。四种触发骰面中央采样的变化范围由约 93.9% 降至 15.6%～24.2%。本地 Web Desktop 预览与新图集 SHA-256 一致。临时战斗中「顺风一击」处于真实可触发状态，悬停并在十张手牌视觉样本中核对。1440 × 900 和 1024 × 768 下的骰子贴图宽分别约 26.4 与 22.5 像素。[触发单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-game-card.png) · [十张手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-ten-hand.png) · [小窗口十张手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-small-hand.png)。用户视觉确认待定。

## 2026-12-21 · P5 用户参考角度

用户在旋转模型页给出红桃骰自由视角截图，希望用该角度。根据截图中的 R3 外轮廓，以模型四面体的圆角几何和正交投影求解旋转参数，得到 yaw=-25.77°、pitch=-29.33°、roll=14°。实际 WebGL 渲染的外轮廓与参考图在对齐尺寸后以 144 个方向采样，均方根差约为 0.112 个截图像素。新增 P5 并作为当前游戏与模型页的默认姿势，P1～P4 供继续对比。

`studio.js` 统一保存五种姿势及默认索引，`viewer.js` 与 `divider.js` 共用该配置。五种骰面的正面保持对应符号，较薄的底部显露相邻花色。P5 初稿使用 00／03 材质，现行触发光效见本文首节。问号使用 04 刻纹及 44.5 母版像素的贴图尺寸。

[用户参考截图与 P2／P5 对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-match.png) · [P5 五种骰面及触发效果](../../../../../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-faces.png) · [五种姿势](../../../../../../output/designs/ui/hand-hd/d4/solid/poses.png)

原生图集与 Web Desktop 预览已同步 P5；像素核对覆盖十个骰面单元、两个无花色一致状态及边缘裁切。临时战斗使用红桃「墨染」进行实际悬停核对，并用真实手牌组件呈现十张卡的隔离视觉样本。在 1440 × 900 和 1024 × 768 下骰子贴图宽约 26.4、22.5 像素，正面符号可辨。已生成 P5 的 8 倍母版、十张 GLB 模型及三张模型评审图。[红桃实机单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-game-card.png) · [十张手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-hand.png) · [小窗口十张手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-small-hand.png)。

## 2026-12-21 · 问号加宽与四面朝向（上轮试配）

用户要求在 03 宽刻基础上进一步加宽，适应手牌缩小后的识别，并让各面的问号朝向有区别。原 03 凹槽外缘半径 0.064，04 试配取 0.075（约增加 17%），05 对照取 0.082（约增加 28%）。超过原宽刻时，凹槽深色槽底的半径同步扩大，材质继续使用 00 原稿铜面。

`mesh.js` 将无花色四面相对各自三角面局部坐标的问号朝向依次设为 0°、180°、300°、60°。P2 正面维持正常阅读方向，其余三面分别倒置到不同朝向。每个面均使用实际凹槽网格。当前试用 04 加宽刻纹。

[03～05 加宽对照及四面正视](../../../../../../output/designs/ui/hand-hd/d4/solid/light/question-wide-faces.png) · [最新四面刻印](../../../../../../output/designs/ui/hand-hd/d4/solid/light/all-faces.png)

原生图集与 Web Desktop 预览已同步。两个无花色单元更新为新问号，像素检查确认无花色两种状态一致，八个有花色单元与原图集一致。临时战斗以实际手牌组件呈现十张卡的视觉样本，其中六张无花色；1440 × 900 时骰子贴图宽约 26.4 个屏幕像素，1024 × 768 时约 22.5 个屏幕像素，完成实际绘制与视觉核对。隔离样本的游戏状态保持一致。[实机悬停单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/question-wide-game-card.png) · [十张手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/question-ten-hand.png) · [小窗口十张手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/question-ten-hand-small.png)。已更新无花色 R2、R3 GLB 模型及 8 倍母版。

## 2026-12-21 · 四面刻印与无花色问号（上轮记录）

用户要求无花色骰子四个面统一刻问号，有花色骰子侧面也刻其他花色。现行模型采用同一套四面体网格和 B1 凹刻工艺。无花色的四个面均使用问号的曲线与圆点，标准刻纹试用外缘半径 0.055，另提供 0.046 与 0.064 两档对照。有花色的骰子四面各使用一次黑桃、方片、梅花和红桃，按正面当前花色将同一四面体转到对应姿势。

`mesh.js` 以面局部坐标雕刻符号；有花色时，按顶点置换保持四面体转动后的花色分布与朝向。供发光着色器使用的距离字段只来自当前正面花色，其他面的凹槽保留暗铜刻印。无花色使用 00 原稿材质。

[四面刻印与触发对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/all-faces.png) · [问号宽度及四面正视](../../../../../../output/designs/ui/hand-hd/d4/solid/light/question-faces.png) · [可旋转模型](index.html)

网格检查确认五种骰面在每一个面均有实质凹槽。四种有花色的模型各含四种标记，正面与有效花色一致，浮点发光距离仅在当前正面有效。无花色的两种状态渲染完全一致。

当前原生图集及其 Web Desktop 预览已同步新四面刻印。十个骰子单元均已更新，两个无花色单元像素一致，铜线完整。临时战斗种子 1 中，「打击」显示四面问号骰，「顺风一击」显示正面发光的黑桃骰。两张实际悬停卡牌及整屏见[无花色单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/question-game-card.png)、[有花色单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/suited-game-card.png)与[实机战斗](../../../../../../output/designs/ui/hand-hd/d4/solid/light/all-faces-game.png)。已更新 8 倍母版及 R2、R3 的十张 GLB 模型。

## 2026-12-21 · 00 原稿／03 高亮与骰子下移、放大（试配）

用户要求常态采用 00 原稿、触发采用 03 高亮，并将骰子稍微下移。当前试用 `studio.js` 中常态铜面提亮量 0、触发提亮量 0.30。满足牌自身的前置条件且可以打出时，暖白光沿花色凹槽亮起。无花色骰面采用 00 原稿材质。

位置评审在 212 × 48 分隔纹坐标内比较原位置、下移 4 和下移 5.5 三档，采用中间一档。随后用户要求稍微放大骰子。`divider.js` 将骰子的贴图尺寸从 40.5 等比增加至 44.5 个母版像素，约为原尺寸的 110%。以刚调整后的底缘 Y=48 为挂点，尺寸评审提供 40.5、44.5、47.5 三档。当前游戏及高清母版试用中间一档，细铜线贯通两端，骰子底缘和牌名之间有可读间距。

[亮度对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/00-03.png) · [位置对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/00-03-position.png) · [尺寸对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/00-03-size.png) · [模型预览](index.html)

`bake.cjs` 更新 8 倍母版 `layers/R3.png` 及原生游戏 `assets/resources/art/hand-dividers.png`。位置和尺寸调整之前，五种常态单元与 00 原稿图集逐像素一致。位置评审确认十个状态的骰面顶部按 4 个母版像素平移。尺寸评审与当前运行时图集共用同一模型、挂点和材质。两个空骰单元以及分隔线仍通过像素核对，骰面没有被图集边缘裁切。

当前 Pink/Cocos Web Desktop 预览已同步同 UUID 的新图集。临时战斗种子 1 中，「顺风一击」使用 03 高亮，「起手拨骰」和空骰面使用 00 原稿。图集与实际 HTTP 响应的 SHA-256 一致，悬停卡牌能够显示完整牌名、类型和效果。[实机单卡](../../../../../../output/designs/ui/hand-hd/d4/solid/light/00-03-game-card.png) · [实机战斗](../../../../../../output/designs/ui/hand-hd/d4/solid/light/00-03-game.png)。用户视觉确认待定。

## 2026-12-21 · 02 明铜与前置花色发光（上轮记录）

《The end》用户选定 02 明铜，沿用 A 方案、R3 和 B1 压印。当前试放角度为 P2。常态提亮铜面中间调并保留深色凹槽，牌自身的前置条件满足且可出牌时，暖白光沿花色轮廓亮起。侧面骰点维持刻痕，空骰面在两种状态下显示同一材质。

[三档对照](../../../../../../output/designs/ui/hand-hd/d4/solid/light/brightness.png) · [四种花色](../../../../../../output/designs/ui/hand-hd/d4/solid/light/selected.png) · [顺风一击触发前](../../../../../../output/designs/ui/hand-hd/d4/solid/light/standby.png) · [顺风一击触发后](../../../../../../output/designs/ui/hand-hd/d4/solid/light/ready.png) · [实机手牌](../../../../../../output/designs/ui/hand-hd/d4/solid/light/hand.png)

`mesh.js` 单独保留顶点到正面花色轮廓的距离。`studio.js` 使用该距离生成发光核心和槽边反光。铜面提亮参数为 0.21，`divider.js` 和 `bake.cjs` 同步生成高清母版和游戏图集。运行时沿用 `CardPresentation.ts` 与 `SuitArt.ts` 的前置状态选择。

原生 Web 导出中的图集与工作区逐字节一致。四种当令状态逐一检查，每组包含相同的六张牌。「顺风一击」在黑桃当令时亮起，同花色的「杂色突袭」缺少先前异色连打记录时维持常态。离线模型也已检查四种花色切换与空白骰面。[状态记录](light/states.json) · [亮度测量](light/measurements.json)

2026-12-20（北京时间） · A 骰面嵌花、R3 顶角圆弧已由用户选择。P2 抬起右侧的摆放角度为本次接入使用的试放角度，待视觉确认。

[圆角对比](../../../../../../output/designs/ui/hand-hd/d4/solid/radius.png) · [四种姿势](../../../../../../output/designs/ui/hand-hd/d4/solid/poses.png) · [五种骰面](../../../../../../output/designs/ui/hand-hd/d4/solid/faces.png) · [交互建模预览](index.html)

四面体的六条棱保留平直，四个顶点通过有理三角曲面收圆。四种花色的轮廓利用 B1 路径生成实质凹槽，铜面与刻纹在同一照明下渲染。现行四面问号和四面花色规则见本文首节。

- `mesh.js` 生成三档闭合网格，R3 每个造型 211,968 个三角面。几何顶点和法线已检查，按重合位置计算的闭合边均由两个三角面共享。
- `studio.js` 提供三维旧铜材质和实时旋转。可用 `glb.js` 导出标准 GLB；导出的模型保存实际凹槽、弧面和锐棱。
- `divider.js` 与 `bake.cjs` 由 R3 模型生成 8 倍母版及游戏使用的 1024×1024 带透明间隔图集。前五格为常态，后五格为对应触发状态。无花色问号模型的两格一致，另提供物资牌的连续铜线。
- 游戏图集位于 `assets/resources/art/hand-dividers.png`。采用原生 SpriteFrame 子区绘制，启用 mipmap，避免斜放及小尺寸下铜线断裂。接入点为 `SuitArt.ts`、`CardPresentation.ts`、`GameDirector.ts`。本轮实际战斗的画面见 [完整手牌](../../../../../../output/designs/ui/battle-hand/current/hand-10.png)。

临时切换设计可使用旋转预览。离线页面与 R3 的五张 GLB 文件位于 `output/releases/The-end-hand-HD/D4/solid/`。当前战斗运行时使用烘焙后的 2D 图层。原生手牌已完成布局及悬停验证。

归档位置为 `viking://~/resources/projects/the-end/designs/ui/hand-hd/d4/solid/`。
