# The end · 02 营地简约标注

2026-12-23 · 已接入正式游戏。[查看实机](../camp-entry-live/desk-camp.jpg)。本目录保留当时的布局对照工具。

[日夜对照](index.html) · [白天桌面](../../../../output/designs/ui/camp-gate-labels/arches/day-desktop.jpg) · [白天横屏](../../../../output/designs/ui/camp-gate-labels/arches/day-phone.jpg) · [日间底图](../../../../output/designs/ui/camp-gate-labels/arches/day.png) · [星夜桌面](../../../../output/designs/ui/camp-gate-labels/arches/night-desktop.jpg) · [星夜横屏](../../../../output/designs/ui/camp-gate-labels/arches/night-phone.jpg) · [夜间底图](../../../../output/designs/ui/camp-gate-labels/arches/night.png)

日夜两稿均去掉门上和立柱的 V 形标记，尖门改圆拱。两版共用同样的标签和交互区域，白天加深局部字影。按左右键切换，「无界面」显示当前光照下的原图。游戏默认白天，可用查询参数 `campLight=night` 检查夜景，未加入游戏时间机制。

沿用 [02 左侧营地底图](../../../../output/designs/ui/camp-gate-parapet/camp.png)，沿用右上声音与设置。左上天数、物资、通关数及分隔线全部从营地试稿移除。五个入口使用同样的宋体、暖象牙色、暗字影、渐隐金线和菱形。标线朝向物件，仓库在箱包下方，进入迷宫在门洞内居中。交互时提亮文字，保持无底板。游戏内数据及其他场景的资源信息不变。

从仓库根目录运行 `node docs/designs/ui/camp-gate-labels/render.cjs`。已用 1440 × 900 和 844 × 390 浏览器视口检查文字、五个物件的中心位置、标签和右上控件点按。截图按完整底图取景，不含评审工具栏。点击「进入迷宫」打开[职业选择试稿](../class-select/index.html)，可返回原有光照。其他控件仅预览选中状态。未做手机真机或完整游戏测试。

正式营地仍由 `assets/game/presentation/ui/GateCampLayout.ts`、`CampFraming.ts` 和 `assets/prefabs/screens/GateCampScreen.prefab` 实现。
