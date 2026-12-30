# The end · 《破局》轻重交叉双斩

2026-12-28 · 用户选定 B 轻重关系＋C 部分交叉，已接入正式战斗。见[美术规范](../../art-bible.md)与[验收手册](../../art-validation.md#breakthrough-fx)。

[完整战场](../../../../output/designs/ui/breakthrough-fx/live.mp4)　·　[两个目标半速](../../../../output/designs/ui/breakthrough-fx/live.gif)　·　[局部慢放](../../../../output/designs/ui/breakthrough-fx/live-slow.mp4)　·　[原 B / 合并版 / 原 C](../../../../output/designs/ui/breakthrough-fx/bc-compare.mp4)

## 正式接入

- `assets/game/presentation/GameDirector.ts` 通过卡牌定义识别普通和升级版。仅对《破局》的实际伤害事件启用专用节奏。`assets/game/presentation/effects/VitalTimeline.ts` 在各自目标内配对命中，保留每击真实生命、吸收量及状态触发。首刀击杀只显示一次。格挡完全吸收的接触不生成刃光。其他攻击保留原时序。
- `assets/game/presentation/effects/StrikeFlash.ts` 复用既有飞牌图层与受击点，首刀等待真实第二击后收尾，防止变帧率下提前离场。`BreakthroughMotion.ts` 计算轻重轮廓、收锋与交叉，和工坊 `tools/card-editor/strike-preview.js` 共用 `StrikeMotion.ts` 的象牙刀光。
- 在「动效与交互 → 破局双斩」调整两击间隔、交叉留锋时间、两刀宽度、长度、用时、次刀亮芯和额外停锋。参数来自 `assets/config/presentation/motion.json` 的 `breakthrough`。基础刃光、圆形落点范围和颜色沿用 `strike` 与 `theme.json`。没有新增存档字段。音效及角色受击动作保持原样。

## 复核

1. 运行 `npm run build:web`、`npm run check:workshop` 和 `npm run test:workshop`。用 `node --test tests/breakthrough-motion.test.cjs tests/strike-motion.test.cjs tests/vital-motion.test.cjs` 检查触发、几何相交、帧率及普通刀光兼容性。
2. 用 `node tools/qa/breakthrough.cjs` 直接读取正式导出和独立存档，检查两个版本、目标、击杀、格挡、快速出牌与减少动态。运行 `node tools/qa/strike-motion.cjs` 检查《打击》。均不加载选稿脚本。
3. 设置 `FFMPEG_PATH` 后运行 `node docs/designs/ui/breakthrough-fx/record.cjs --live` 和 `node docs/designs/ui/breakthrough-fx/release.cjs`。用 `node docs/designs/ui/breakthrough-fx/serve.cjs 7496 --live` 开启[正式效果试打](http://127.0.0.1:7496/)。样本关闭存档，临时发入《破局》，由原生命令处理出牌和结算。正式录像不加载候选刀光，按实际节点角度、位置与时间离线核对刃线相交。
4. [历史三案](../../../../output/designs/ui/breakthrough-fx/compare.mp4)留作对比。重录历史样本时，将 `BREAKTHROUGH_WEB_DIR` 指向接入前导出，按顺序运行 `record.cjs`、`board.cjs`、`check.cjs`。`study.json` 和 `slashes.js` 只复现旧选稿。正式试打可通过 `BREAKTHROUGH_RELEASE_DIR` 指定游戏导出。

实机证据在 `output/verification/breakthrough-release/`，归档为 `viking://~/resources/projects/the-end/designs/ui/breakthrough-fx/release/`。试演资料另存同级 `study/`。
