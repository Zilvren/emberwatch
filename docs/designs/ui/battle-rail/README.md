# The end 地表战斗顶板

2026-12-31 · B2 已确认并接入正式 Web Desktop

[风过花坡](../../../../output/designs/ui/battle-rail/native/trail-top.png) · [林间空地](../../../../output/designs/ui/battle-rail/native/forest-top.png) · [战士](../../../../output/designs/ui/battle-rail/native/warrior-top.png) · [验收记录](../../art-validation.md#stone-rail)

左侧遗物、右侧导航居中对齐，血条与状态在下方。保留 E3 牌组和 T2 背包、地图、齿轮。战斗采用独立透明贴图，读数和图标不受底板透明度影响。默认 40% 透明度等于 60% 不透明度。资源异常时保留渐隐背景，其他场景沿用此前布局。

## 数据与资源

- `assets/config/presentation/battle-hud.json` 的 `navigation.transparency` 是 0 到 100 的透明百分比。工坊「资源 → 战斗界面 → 战斗导航」提供图像预览和编辑，资源标识只读。
- 源画为 `art-source/ashen-labyrinth/interface/battle-stone-rail.png`。在根目录运行 `node tools/stage-art-review.cjs` 后，可用 `node output/designs/ui/battle-rail/export-stone.cjs` 重新生成 `assets/resources/art/battle-stone-rail.png`。常规构建直接加载原生 SpriteFrame。
- 显示和层级由 `BattleHudArt.ts`、`TideBattleLayout.ts`、`StatusBarBattle.ts` 处理，布局由 `StatusBarLayout.ts`、`BattleRelicBar.ts` 管理。遗物说明使用共用悬停组件的避让参数。

## 正式包复核

在匹配当前项目的 Web Desktop 构建下，先准备评审目录，再运行 `node output/designs/ui/battle-rail/serve.cjs --native`，另开终端执行 `node output/designs/ui/battle-rail/native-check.cjs`。正式包复核仅向测试页提供内存存档，不加载 `rail.js` 或替换游戏素材。截图和检查记录在 `output/designs/ui/battle-rail/native/`。

## 历史评审范围

第一轮在现行布局旁对照 A 完整横栏、B 青石横栏与 C 左右双区。三版沿用已有牌组、背包、地图、设置图标，默认按原图标的 125% 展示。用户倾向 B 的布局，要求检查底板对背景的遮挡。第二轮只看风过花坡与林间空地。当时透明度尚未选定。

B 将遗物放在左上、导航放在右上，左侧生命条位于遗物下方。第二轮只改变青石底板及其边缘和投影的透明度。原稿、B1、B2、B3 依次为 0%、20%、40%、60% 透明。图标、生命、状态、数字与交互区域保持不变。

## 观察与证据

在 1440 × 900 的五遗物样本中，最右遗物的点击区止于横坐标 290，牌组入口从 1120 开始。两者之间 830 像素约占画宽的 58%。B3 能重新看到这段范围内的星点、云带和树冠。天空仍有连续的石栏下缘，林间叶簇与石纹有局部重叠。改变透明度减轻了遮挡，未改变占位或图标画法。该判断只适用于此次评审。

- [第一轮布局](../../../../output/designs/ui/battle-rail/compare.png)
- [原稿与 B3 在两处地表的对照](../../../../output/designs/ui/battle-rail/opacity/visibility.png)
- [风过花坡四档](../../../../output/designs/ui/battle-rail/opacity/compare.png) · [林间空地四档](../../../../output/designs/ui/battle-rail/opacity/forest-compare.png)
- [Web Desktop 抽查记录](../../../../output/designs/ui/battle-rail/opacity/checks.json) 包含两个场景、844 × 390 横屏模拟、单件遗物共 16 组样本。核对底板 alpha、控件布局和读数，验证按键调整和牌组入口。未进行手机真机或全流程验收。

## 历史试稿复现

评审代码位于 `docs/designs/ui/battle-rail/`。`serve.cjs` 在 Web Desktop 导出上使用独立内存存档。`rail.js` 调整战斗中既有节点的布局，`surfaces.js` 将美术底板置于控件后。入口为 `index.html` 和 `transparency.html`。正式项目无需加载这些脚本。

1. 准备与源码匹配的 Web Desktop 导出及 QA 工具所需的编译产物。默认使用 `build/web-desktop`，也可用 `THE_END_QA_WEB_DIR` 指定隔离导出。
2. 执行 `node tools/stage-art-review.cjs`。青石底图放在 `output/designs/ui/battle-rail/blue-lintel.png`。原图和生成提示词可从 `viking://~/resources/projects/the-end/designs/ui/battle-rail/preview/` 的 `blue-lintel.png` 和 `prompt.md` 取回。
3. 进入 `output/designs/ui/battle-rail/`，运行 `node serve.cjs --transparency`。另开终端在同一目录运行 `node transparency.cjs` 生成地表实机截图和核验记录，再打开服务输出的本机根地址。
4. 点击任一对照行进入对应试打。数字键 0 至 3 切换四档，左右方括号分别减、加 5 个百分点。刷新重置试打进度。第一轮使用 `node serve.cjs` 与 `node capture.cjs`，战斗中按 0、A、B、C 切换布局。
