# The end · 星辉高台节点画法与旅行箱配色

2027-01-02 · 已接入 04 轮廓与 A 栗棕版。普通战斗沿用第一排第二枚斜剑，剑尖和两侧草叶一起切入图集。正式来源为 `art-source/ashen-labyrinth/route-map/terrace-landmarks.json`，打包入口为 `tools/author-terrace-icons.cjs`。09 缩放仍为试配。

## 2027-01-01 试配留档

[三种箱色](../../../../output/designs/ui/terrace-fieldbook/cases.png) · [A 栗棕](../../../../output/designs/ui/terrace-fieldbook/cognac-sheet.png) · [B 深青](../../../../output/designs/ui/terrace-fieldbook/petrol-sheet.png) · [C 酒红](../../../../output/designs/ui/terrace-fieldbook/wine-sheet.png) · [高台实机](../../../../output/designs/ui/terrace-fieldbook/cognac-focus.png) · [全图](../../../../output/designs/ui/terrace-fieldbook/cognac-all.png) · [分层](../../../../output/designs/ui/terrace-fieldbook/zoom.png)

旗帜、斜插单剑、系红布的直剑、带残月和披风的首领剑沿用用户选中的轮廓关系。用右上四控件的实体手绘、干净暗边和大色块统一表现。营火只剩交叉木柴与火焰，出发点改成连续的青铜色金属拱门与木门槛。以旅行箱替换石材，物资箱用方锁，遗物箱保留太阳锁扣，已领取状态打开箱盖。新图例采用“物资箱”和“区域门锁”。旧画法及各自的旧材质仅供追溯。

同色组的普通箱、遗物箱和已打开状态成套使用，另外九枚图标共用一套。三组由内置 image_gen 分别重绘，箱盖、束带和锁扣有轻微笔触差异。用户选用 A 栗棕，深青和酒红保留作对照。

[04 至 08 画法留档](../../../../output/designs/ui/terrace-fieldbook/styles.png) · [绘制提示](../../../../output/designs/ui/terrace-fieldbook/prompts.md) · [试配数据](../../../../output/designs/ui/terrace-fieldbook/regions.json) · [视图检查](../../../../output/designs/ui/terrace-fieldbook/report.json) · [图例检查](../../../../output/designs/ui/terrace-fieldbook/legend-report.json)

方向 09 在全图以单独绘制的简笔轮廓保留地标类别，常态与放大分别显示新版中等和高精度帧。只在可选目标上响应悬停。评审复用 `assets/game/presentation/map/` 原生场景，`live.js` 通过内存图集更新可见精灵，`glyphs.js` 提供简笔画法，`study.json` 维护角色、配色与切换参数。角色命中区、迷雾和相机沿用游戏逻辑。

复现使用当前 Web Desktop 导出。在项目根目录运行 `node tools/stage-art-review.cjs`，将归档中 approved-shape、print、shadows、guide、brush、cognac、petrol 和 wine 的透明 PNG 放至 `output/designs/ui/terrace-fieldbook/`，从该目录运行 `node regions.cjs` 及 `node serve.cjs`。保持该服务开启，另开终端依次运行 `node capture.cjs` 和 `node review.cjs`。在 origin.txt 对应地址下访问 `/book/index.html`。试配中 1–3 切换箱色，9 进入缩放分层。

验证使用种子 17 的初始地图和独立全揭示进度，后一份预览通过游戏命令领取一处遗物并走回相邻地点。10 个模式各 8 个视图，核对节点、边、迷雾、相机、触点和切换前后导出进度，实际选路到 b0-n8。另复测图例、缩放、悬停和对照页。工坊表校验及 16 项地图测试通过。小屏使用浏览器模拟，用户视觉验收待定。
