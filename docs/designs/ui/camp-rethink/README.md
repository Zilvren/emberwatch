# The end · 01 营地首屏重新构图

2026-12-23 · 三个候选方向，未定稿、未接入。当前制作范围限于营地，主角和怪物留到最后。

[打开布局对照](index.html) · [上一轮](../camp-first-screen/index.html) · [新底图](../../../../output/designs/ui/camp-rethink/night.png)

沿用无存档时直接进入营地的路径。使用上一轮桌面营地无标签画面作为重绘参照，后移视点，星空与荒地在左，发光方尖碑和营地陈列在中间，阶梯与迷宫门洞在右。游戏名字标是营地界面的一部分，不加第二次点击。新背景、星形字标、图标与字号均为试稿。三个候选的物件位置与角色缺席状态一致。

| 稿 | 操作方式 | 要比较的取舍 | 桌面与横屏 |
| --- | --- | --- | --- |
| 00 | 当前游戏五个入口 | 既有无存档首屏，原图只读 | [桌面](../../../../output/designs/ui/camp-first-screen/desk-00.jpg) · [横屏](../../../../output/designs/ui/camp-first-screen/phone-00.jpg) |
| A | 左侧列出五项，出发优先 | 容易扫读，左侧星空较暗 | [桌面](../../../../output/designs/ui/camp-rethink/desk-A.jpg) · [横屏](../../../../output/designs/ui/camp-rethink/phone-A.jpg) |
| B | 左下营地四项，右下出发 | 看清门与台阶，按钮位置稳定。画中物件仅作提示 | [桌面](../../../../output/designs/ui/camp-rethink/desk-B.jpg) · [横屏](../../../../output/designs/ui/camp-rethink/phone-B.jpg) |
| C | 直接点选门、方尖碑、书、天平与宝箱 | 地点与行为相连。小尺寸下四个物件间距受限 | [桌面](../../../../output/designs/ui/camp-rethink/desk-C.jpg) · [横屏](../../../../output/designs/ui/camp-rethink/phone-C.jpg) |

00 和首日数据来自 `../camp-first-screen/`。从仓库根目录运行 `node docs/designs/ui/camp-rethink/render.cjs` 可复现六张候选。评审页只在选中时改变样式，不触发声音、读写存档或执行游戏命令。桌面 1440 × 900 及横屏模拟 844 × 390、740 × 360 已检查七个入口的预览点选、画幅切换和左右键。未做手机真机、返营提示与长数字验收。

当前游戏实现见 `assets/prefabs/screens/GateCampScreen.prefab`、`assets/game/presentation/ui/GateCampLayout.ts` 和 `CampFraming.ts`。选稿后需单独调整原生布局、热区和不同画幅的构图。出发仍由 `UiActionRouter.ts` 打开 `EntrySelection.ts`。
