# The end · 01 门外营地首屏

2026-12-23 · UI 候选，待选，未接入。按玩家进入游戏的顺序逐屏评审，主角和怪物最后设计。

无存档进入星空营地。第一眼辨认迷宫入口，随后能找到方尖碑、日志、天平和仓库。保留 D1 外墙、1＋ 门高和发光方尖碑，不增设标题页。点击大门后由 `assets/game/presentation/ui/UiActionRouter.ts` 打开 `EntrySelection.ts`。后续页面另审。

## 选稿

00 为新浏览器上下文中 Web Desktop 的未改动首屏。A、B、C 共用同一机位、物件、主入口轮廓、渐隐顶栏及字号，只改四个次要入口的文字底色。保留天数、物资、通关数、声音与设置。主入口沿用暖象牙字，顶部收尖呼应门楣。细线末端向物件一侧收束。点选时加强底色与边线。

- A 深色铭牌在亮地面上最稳，四处硬边占画面较多。
- B 淡墨托底减轻墙面与书桌上的遮挡，仓库仍有局部对比。建议先看此版。
- C 仅留字标，方尖碑附近最开阔。暖色石面上的仓库读数更依赖字影。

## 复核

打开 [对照页](index.html) 切换桌面、手机横屏，按左右键换稿。00 为截图，候选稿仅模拟点选，不执行真实游戏命令。两组素材来自同一版 Cocos 原生营地，取景与控件沿用 `assets/prefabs/screens/GateCampScreen.prefab`、`assets/game/presentation/ui/GateCampLayout.ts` 与 `CampFraming.ts`。试稿保留物件热区并让超出热区的文字也响应点击。首日无结算信息，返营提示和长数字另验。

已有 Web Desktop 构建时从根目录运行 `node docs/designs/ui/camp-first-screen/capture.cjs` 读取布局与无标签场景，再运行 `node docs/designs/ui/camp-first-screen/render.cjs`。桌面 1440 × 900 和横屏模拟 844 × 390 已核对三档预览、七个控件的点选状态及键盘切换，另查横屏模拟触摸。未做真机或完整游戏测试。
