# The end · 02 门洞与左侧营地

2026-12-23 · 门洞和摆位方向已选，合成稿待审，游戏未接入。

[交互评审](index.html) · [桌面](../../../../output/designs/ui/camp-gate-parapet/desktop.jpg) · [横屏](../../../../output/designs/ui/camp-gate-parapet/phone.jpg) · [无界面](../../../../output/designs/ui/camp-gate-parapet/camp.png) · [门洞参照](../../../../output/designs/ui/camp-gate-study/02.png) · [用户摆位图](../../../../output/designs/ui/camp-gate-parapet/placement.jpg)

保留 02 深色尖门与门内薄雾，试配同稿的长墙和星空湖景。用户新图提供物件位置。方尖碑立在左侧矮墙，树纹自身发光。矮墙上摆日志和羽毛笔，天平在下方低台，空盘不陈列商品。箱包放在阶梯左侧地面。右侧石路保持畅通。

底图与标签分离。预览用上一轮的 [图标](../camp-rethink/graphics.js)。按「进入迷宫」只显示用户的选人构图参考，Esc 返回。点击其他入口仅演示反馈。运行 `node docs/designs/ui/camp-gate-parapet/render.cjs` 可复现桌面与横屏模拟。已在 1440 × 900、844 × 390 浏览器视口中检查五个物件中心、文字点按及切换。横屏保留完整构图，预览不包含真机适配和存档操作。

若接入，须重定 `assets/game/presentation/ui/CampFraming.ts` 坐标，并复核 `GateCampLayout.ts` 与 `assets/prefabs/screens/GateCampScreen.prefab`。
