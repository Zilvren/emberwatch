# The end · 高清手牌模板

**2026-12-21 · 顶光试配。** 按用户反馈压低 P5 骰子的上方主光及反射，试用 02 档减弱 16% 的光源参数，常态和触发共用该铜面照明。见[顶光提案](../../../../output/designs/ui/hand-hd/d4/solid/light/top-light-compare.png)及[五种骰面对照](../../../../output/designs/ui/hand-hd/d4/solid/light/top-light-faces.png)。

**2026-12-21 · 花色实心凹刻已选。** 用户选定 03 深刻实心，将四种原镂空轮廓的内部实际凹刻入铜面，保持 P5 姿态及当前常态铜面受光。见[原镂空与三档实心凹刻](../../../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-compare.png)及[各花色的触发效果](../../../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-faces.png)。

**2026-12-21 · P5 四面骰摆放角度。** 根据用户提供的红桃自由视角截图复现 P5，并用于实际骰子图集。见[截图复现对照](../../../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-match.png)、[P5 五种骰面的现行发光](../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-faces.png)与[小窗口实际手牌样本](../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-small-hand.png)。

**2026-12-21 · 四面刻印。** 用户确定无花色骰子的四面刻问号，要求各面采用不同的倒置方向，并在 03 原宽刻的基础上加宽以适应小尺寸手牌。有花色的四面分别刻黑桃、方片、梅花、红桃，正面对应当前有效花色。问号使用 04 加宽试配。详见[四面刻印对照](../../../../output/designs/ui/hand-hd/d4/solid/light/all-faces.png)与[问号加宽及四面朝向](../../../../output/designs/ui/hand-hd/d4/solid/light/question-wide-faces.png)。

**2026-12-21 · 骰子及帘布比例。** 四面骰使用 00 原稿铜面，个人前置满足时正面花色局部发光，底缘下移 4 个母版像素并放大约 10%。用户已选定四种帘布约缩小 18%，顶部挂点固定。原生游戏和高清评审共享当前主题尺寸。Web Desktop 原生构建通过，临时战斗六张手牌的帘布布局实测均为 56 × 103、顶部 Y=49，已悬停检查触发牌的完整卡面。见[四面骰亮度、位置及尺寸](d4/solid/README.md)、[花色发光对照](../../../../output/designs/ui/hand-hd/d4/solid/light/glow-only-compare.png)、[帘布三档对照](../../../../output/designs/ui/hand-hd/curtain-scale.png)、[实机单卡](../../../../output/designs/ui/hand-hd/curtain-game-card.png)与[实机战斗](../../../../output/designs/ui/hand-hd/curtain-game.png)。

**最新选择（2026-12-20）。** 四面骰已定 A 和 R3。五种实际骰面由 [三维模型](d4/solid/README.md) 生成，接入游戏前置状态显示。手牌实机沿用低位浅弧并展示完整效果文字，参见 [当前十张手牌](../../../../output/designs/ui/battle-hand/current/hand-10.png)。此前 B1 铜线及 A／B／C 对照保留为评审历史。

2026-12-20 · 评审稿 · 已选 B1 镂空花色，铜边版本待选。归档于 `viking://~/resources/projects/the-end/designs/ui/hand-hd/`。

[整牌对照](../../../../output/designs/ui/hand-hd/compare.png) · [局部对照](../../../../output/designs/ui/hand-hd/craft.png) · [原插画试配](../../../../output/designs/ui/hand-hd/painted.png) · [四种花色与原纹](../../../../output/designs/ui/hand-hd/suits.png) · [交互评审](index.html)

## 职业标记

有前置效果的牌按职业显示专属图案。四面骰职业使用四面体骰子，位置待选。无前置效果不显示职业标记。花色单独显示。见[职业标记评审](d4/README.md)、[条件对照](../../../../output/designs/ui/hand-hd/d4/positions.png)与[满手模拟](../../../../output/designs/ui/hand-hd/d4/fan.png)。

## 三种铜边

同一张牌固定费用、帘形、字号、挂点和 B1。00 用旧图集作参照。三种新稿改变护边和分隔线的截面，保持同一套铜色、光向和石底。

| 方案 | 细节 | 帘形 | 适合观察的地方 |
| --- | --- | --- | --- |
| 01 平磨细边 | [放大单牌](../../../../output/designs/ui/hand-hd/inspect-01.png) | [四种帘形](../../../../output/designs/ui/hand-hd/types-01.png) | 薄而柔和，窄线不抢牌名 |
| 02 圆脊旧铜 | [放大单牌](../../../../output/designs/ui/hand-hd/inspect-02.png) | [四种帘形](../../../../output/designs/ui/hand-hd/types-02.png) | 边缘高光顺着弧度滚到暗部，和 B1 轮廓接近 |
| 03 双棱深槽 | [放大单牌](../../../../output/designs/ui/hand-hd/inspect-03.png) | [四种帘形](../../../../output/designs/ui/hand-hd/types-03.png) | 外框中央凹槽把两道亮边分开，缩小时边缘最重 |

## 文件与尺寸

- 牌体宽高为 224 × 340，8 倍母版为 1792 × 2720。整牌 PNG 每边另留 64 像素透明边，合计 1920 × 2848，保留原来超出牌顶的火焰尖。不要把含透明边的图片直接缩成牌体尺寸。
- [layers](layers/) 里的 `slate.png` 为暗石底。三副 `rim` 含原内外两圈包边及角花。三副 `wire` 为 1696 × 192 的分隔线，牌面左上角坐标 (6, 200)。`spade`、`diamond`、`club`、`heart` 都是 B1，居中于 (112, 215.2)，显示 15 × 15，四种花色共用旧铜明暗。无花色、无前置的牌与物资改用 `plain` 连续铜线。旧直边菱形仅作历史参照。
- 帘布沿用交叉束紧、自然垂弧、05 中央提帘 B、02 左提斜垂 B。普通灰布、原缝边亮度方向。左上角的重量和体力数字独立排版。原有卡内插画只用于检查插画装入后的视觉层次。本次不更改插画或稀有度规则。
- [template.js](template.js) 给出独立图层、透明图集的像素区域和锚点。[copper.js](copper.js) 定义铜线、饰角与底板的纹理。[绘制提示词](prompts.md) 保留布料和金属件的图源。母版对应游戏的 `CardFaceAssets.ts`、`CardPresentation.ts` 和 `SupplyCardFace.ts`。最终版本待选，未覆盖游戏原生图集。

## 预览与导出

在项目内打开 `index.html` 可对照各版，按住空格查看旧稿。独立预览 `output/releases/The-end-hand-HD/Hand-HD.html` 内含素材，可离线导出。点击对应牌面切换到单牌，选择“高清单牌”导出带示例文字的空插画单牌，选择“透明模板”导出保留挂件与花色、去掉文字与数字的透明开窗模板。查看原插画只改变预览。

项目根目录下执行以下命令可重建独立母版与离线文件。需要 Node、项目内 Playwright 和 Chrome。可通过 `CHROME_PATH` 指向本机浏览器。正常游戏构建不会执行这些命令。

```sh
node docs/designs/ui/hand-hd/make-layers.cjs
node docs/designs/ui/hand-hd/d4/examples.cjs
node docs/designs/ui/hand-hd/export.cjs
```

## 本轮校验

已核对三种边框、五种分隔纹、四种帘形和原图切换，检查 390、1024、1440、1920 宽度的页面布局。三种版本分别导出黑桃示例及四张透明 PNG，校验 15 张的尺寸、透明外缘和插画窗口。离线页已实测打开、缩放、保存带字图与透明图。检查范围为模板和导出，不包含游戏内战斗表现。
