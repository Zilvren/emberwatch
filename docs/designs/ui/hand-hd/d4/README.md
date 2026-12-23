# The end · 四面骰职业标记

**最新选择（2026-12-21）。** 用户选择 A 方案和 R3 圆角，采用真实三维四面体的骰面压印。无花色四面刻问号，采用不同倒置朝向，问号试用 04 加宽刻纹。有花色四面各刻一种花色，正面对应当前花色，用户选定 03 深刻实心凹刻。P5 为依据用户截图拟合的当前实机角度。完整说明见 [A／R3 模型](solid/README.md)。下方记录此前挂点和显示状态对照。

2026-12-20 · 设计评审。已确认按职业区分前置效果标记，四面骰使用四面体骰子。无前置效果不显示职业标记。位置 A、B、C 待选。归档于 `viking://~/resources/projects/the-end/designs/ui/hand-hd/d4/`。

[交互对照](index.html) · [三方案触发前后](../../../../../output/designs/ui/hand-hd/d4/positions.png) · [整张空牌](../../../../../output/designs/ui/hand-hd/d4/complete.png) · [套入插画](../../../../../output/designs/ui/hand-hd/d4/illustrated.png) · [十张手牌](../../../../../output/designs/ui/hand-hd/d4/fan.png)

## 显示规则

| 例子 | 中央分隔纹 | 前置标记 |
| --- | --- | --- |
| 打击、防御与物资 | 两道铜线贯通 | 无 |
| 起手拨骰 | B1 梅花 | 无 |
| 顺风一击，未满足 | B1 黑桃 | 旧铜四面骰，6 点伤害 |
| 顺风一击，已满足 | B1 黑桃 | 四面骰亮起，11 点伤害 |

花色与前置效果独立判断。花色来自当前有效花色，染牌只改变图案。前置标记读取 `CardViewModel.conditionState`。值为 `none` 时不绘制职业标记，也不保留旧菱形或预留空孔。`unmet` 显示暗铜骰，`ready` 提亮骰子棱线。骰点固定，仅辅助辨识形体，不展示掷骰点数。形状随职业变化，其他职业尚未定图。牌堆和非战斗界面不凭牌色推断前置状态。

## 对照

| 方案 | 用途 | 样牌 |
| --- | --- | --- |
| A 骰面嵌花 | 花色嵌入骰子正面，轮廓最大 | [状态](../../../../../output/designs/ui/hand-hd/d4/rule-A.png) · [四种花色](../../../../../output/designs/ui/hand-hd/d4/suits-A.png) |
| B 中置小骰 | 骰子落在中央拱肩上方，花色保持在原位 | [状态](../../../../../output/designs/ui/hand-hd/d4/rule-B.png) · [四种花色](../../../../../output/designs/ui/hand-hd/d4/suits-B.png) |
| C 左端小骰 | 骰子取代左端线扣，叠牌时仍可看到触发状态 | [状态](../../../../../output/designs/ui/hand-hd/d4/rule-C.png) · [四种花色](../../../../../output/designs/ui/hand-hd/d4/suits-C.png) |

使用 02 圆脊旧铜作固定底稿。B1 镂空花色沿用 15 像素原位。满手对照采用 1440 × 900 战斗几何，A、B 的部分中线会被相邻牌覆盖，C 左端提示完整。C 不解决花色自身被遮挡的问题。界面使用实牌的条件读数做示范，保留现有游戏规则和原生资源。

## 复核

`examples.cjs` 通过 `SuitCombat.preview`、`SuitCardContext` 和 `CardViewModel` 生成 `cards.js`。样牌按各自独立局面取值，换防的已满足样本包含上一张异色当令牌。满手图的两张顺风一击使用黑桃当令，其他牌没有个人当令加成。触发示例不推断目标、体力或玩家是否可支付。

在项目根目录运行 `node docs/designs/ui/hand-hd/d4/examples.cjs` 可刷新样本，再运行 `node docs/designs/ui/hand-hd/export.cjs` 导出离线页和透明图标。挂点由 `die.js` 提供。模板独立于游戏引擎，便于比较，未选择最终挂点。

已在项目页面和独立离线页检查三种位置、四种花色、条件切换、缩放和满手布局。
