# The end · 右上角顶栏与战斗画风复核

2026-12-31。评审稿，尚未选定。只改变独立试打页的精灵与排布，正式资源仍沿用[现行顶栏](../README.md)。

## 右上角对照

在[同一场景](../../../../../output/designs/ui/top-icons/bluestone/compare.png)核对三种处理。牌组使用 `art-source/ashen-labyrinth/interface/pile-swords.svg` 的 draw 剑形和 `pile-bluestone.svg` 的底纹。卷毯背包、卷轴和双滑杆沿用各自功能轮廓，统一左上受光、低饱和金属和蓝灰阴影。A 保留原位，B 将牌组与背包、地图与设置分为两组，C 试加一块与上边缘相连的青石底。125% 是对照用倍率，未变更游戏设置。

从项目根目录执行 `node tools/stage-art-review.cjs`，再执行 `node output/designs/ui/top-icons/serve.cjs --bluestone`。另开终端依次执行 `node output/designs/ui/top-icons/capture.cjs --bluestone` 和 `node output/designs/ui/top-icons/bluestone/check.cjs`。打开本地 `bluestone/origin.txt` 记录的地址，选择林间或草地。0、A、B、C 切换画法，1、2、3 切换倍率。通过临时存档和只读预览进入战斗。检查了真实按钮盖住图形的范围、相邻热区、12 处悬停、四个入口、桌面与 844 × 390 横屏窗口，不代表手机真机验收。

## 战斗界面评审意见核查

- 在 `BattleScreen.prefab` 中确认沙漏与暂停图标仍有引用。`EnemyIntent.render` 根据攻击、准备与延迟分别显示三种图标。当前 `EncounterEngine` 初始化为攻击意图，`EncounterValidation` 也要求它为攻击。使用两职业各运行 30 个敌人的首轮预览，60 次均为攻击。暂停另需 `calm.deferred` 为 `scheduled`。证据不足以证明这些图标应删除或优先重画。
- 状态图标 C2 依靠明暗分面和小投影辨认，尺寸小于攻击意图，适合减少细节。优先对照护盾上缘、断剑刃口和裂盾暗面，避免增加一圈厚框或改变状态颜色语义。
- 体力球与卡牌费用共用材质，战斗骰与固有遗物、手牌分隔件有对应关系。四角材质可以不同，可先对照高光宽度、接触暗部和色温，避免局部独立改动破坏已有对应关系。
- `BattleRelicBar.carriedRelics` 按固有、随行、探索获得的顺序排列。`StartingRelicArt.ts` 与 `artwork.relicFrames` 使用不同素材。在当前 Web Desktop 导出中以临时数据同时显示职业遗物、四种高台遗物、格挡及两种敌方状态，分别比较[魔术师](../../../../../output/verification/battle-art-review/magician.png)与[战士](../../../../../output/verification/battle-art-review/warrior.png)。职业遗物中的暗部与高台物件的高饱和亮面差异最明显，二者共用一个栏位语义，值得先校准。该画面为受控验收样例，未写入玩家进度。

OpenViking 资料位于 `viking://~/resources/projects/the-end/designs/ui/top-icons/bluestone/`，`preview/` 保存实机图和验证数据。以上建议均待评审。
