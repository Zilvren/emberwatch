# The end · 通用卡背小尺寸试配

2026-12-26 · 当前按用户指认的 A「双头方尖碑」原稿接入，见[现行美术规范](../../art-bible.md)和[实机核对](../../art-validation.md#obelisk-live)。下文为此前的试配记录，旧版石阶和帷幕火焰仅保留作对照。重新运行历史脚本时，00 会读取当时的游戏构建。

[原尺寸切换](index.html) · [卡背与两个牌堆](../../../../output/designs/ui/card-backs/readability.png) · [横屏与手牌](../../../../output/designs/ui/card-backs/sizes.png) · [简化前后](../../../../output/designs/ui/card-backs/paired.png) · [放大卡背](../../../../output/designs/ui/card-backs/simplified.png) · [初稿与留边](../../../../output/designs/ui/card-backs/spacing.png) · [绘制提示](prompts.md)

## 先从战斗尺寸判断

| 方向 | 主纹调整 | 缩小时的观察 |
| --- | --- | --- |
| 00 原版 | 后两张牌为帷幕火焰。顶牌的抽、弃入口各有石阶插画 | 保留现行显示，用于核对位置与读数 |
| A3 宽带织结 | 去掉暗纹和金线，用大块银蓝明暗表现四条织带 | 中央镂空留得住，交叠处仍比其余方向复杂 |
| B3 断环月门 | 多重回廊收成一道断环与一弯月牙 | 形状和营地月轮相呼应，金色块面也最醒目 |
| C3 独星 | 去掉星轨、碎星和细光线，仅留中空四芒星 | 缩小时较容易辨认，符号本身较常见 |
| D2 金印近景 | 保留 D 的完整卡背，牌堆小图取中央 592 像素宽的画面 | 门洞的开口更清楚，金印占据的面积小于 B3 |

## 使用与复核

- [试配参数](study.json)将每个版本的主纹中心映射到牌堆原有插图槽。图案等比取景。主纹约占 1440 × 900 桌面 53 个 CSS 像素、844 × 390 横屏 23 个 CSS 像素，指槽位宽度。按住「看上一轮」比较轮廓，也可点原尺寸样例查看整卡。
- [隔离预览](preview.cjs)加载现有 Web Desktop 构建，[切换脚本](live.js)复用 BattleControls、DeckStackGraphic 的精灵、层级、角度和读数。原版直接还原原资源。训练战斗关闭存档。点击上方编号切换，H 收起或展开，收起后可点屏幕顶部中央。0 返回原版，反复按 1 至 4 切换同方向各轮。
- [实机检查](../../../../output/designs/ui/card-backs/checks.json)覆盖开局、打出三张牌、第二回合与横屏两种状态。对照同一状态下的存档数据、按钮范围、位置、角度、张数和牌层。整卡和放大牌堆是额外展示，前者沿用原生金属边，后者放大现有组件。D 与 D2 仅改变牌堆取景。
- 复现时将归档 first/ 与 readable/ 内十张不带视图后缀的底纹 PNG 放入 `output/designs/ui/card-backs/`。三个带 -inset 的文件也是底纹，D2 直接复用 seal.png。运行 `node docs/designs/ui/card-backs/preview.cjs --capture` 重拍，再运行 `node docs/designs/ui/card-backs/preview.cjs`，访问本机游戏试配和 /compare 评审页。图集与 UI 代码均未写入正式包。
- 截图来自桌面浏览器和模拟触屏，未做实体手机测试、完整游戏回归或用户定稿。

## 2026-12-26 · 卡背与职业的关系

按[现行美术规范](../../art-bible.md#magician)，手牌属于玩家，只有魔术师能接触玩家手中的牌。所有职业共用同一款卡背，魔术师也不例外。卡面左上角的帘形与帘色沿用定稿。

**闭帘试配已撤下。** 由「遮住、揭开」推导出整面窗帘是这轮设计中的误读。用户明确不希望卡背本身是一幅窗帘，不能把这次反馈仅归结为反光。E、F、G、H、E2、F2 和 E0 明度样本仅供历史核对，均未进入正式游戏。历史材料见[试配记录](../../art-validation.md#card-backs-curtain-archive)。

<a id="counterforms"></a>
## 2026-12-26 · 第二轮背纹关系

The end · 构图讨论。01 至 03 已淘汰，04 至 07 为新候选。纸底和用色只为同场比较，正式游戏未替换资源。本次不处理牌堆、计数或按钮。

[交互评审](counterforms.html) · [无提示图](../../../../output/designs/ui/card-backs/counterforms/neutral.png) · [构图对照](../../../../output/designs/ui/card-backs/counterforms/proof.png) · [标示负形](../../../../output/designs/ui/card-backs/counterforms/key.png)

先观察未标注的剪影，再标出负形，最后看旋转和灰度。04 用浪头边缘围出深色鱼身，05 用月弧的内边勾出侧脸，06 在浅色折带之间留出转折通道，07 让两边山脊形成针叶树的轮廓。暖色提示只用于解释图形关系。

[印版](counterforms-art.cjs)使用原创矢量路径与纸纹，读取[配置](counterforms.json)。采用游戏 `card-rarity.png` 的现有卡框。背纹在 960 × 1440 下旋转 180° 逐像素核对，外框不参与对称性检查。[核对结果](../../../../output/designs/ui/card-backs/counterforms/print-checks.json) · [页面检查](../../../../output/designs/ui/card-backs/counterforms/view-checks.json)。缩略图用于比较图案，未接入战斗。

运行 `node docs/designs/ui/card-backs/counterforms.cjs` 生成稿件，随后可选运行 `node docs/designs/ui/card-backs/counterforms.cjs --serve` 启动本地对照页。
