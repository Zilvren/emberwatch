# The end · 玩家格挡 B 锻成

2026-12-28 · 用户选定 B，已接入当前分支的 Web Desktop 构建。美术决定见[项目美术规范](../../art-bible.md)，证据见[美术验收手册](../../art-validation.md#guard-fx)。

[当前构建原速](../../../../output/designs/ui/guard-fx/live.mp4)　·　[格挡半速](../../../../output/designs/ui/guard-fx/guard.gif)　·　[格挡慢放](../../../../output/designs/ui/guard-fx/guard-slow.mp4)

## 正式接入

- `assets/game/presentation/ui/BattleVitals.ts` 在玩家血条上按格挡前后值及真实吸收量触发反馈。首次获得、叠加和部分吸收分开处理。护甲、血条、已有碎盾逻辑及战斗数值保持原样。
- `assets/game/presentation/effects/GuardAssembly.ts` 使用三个模板裁切玩家原有的盾面。数字与提示目标独立，格挡结束或切屏时恢复原组件。相邻事件复用同一套节点。
- `assets/game/presentation/effects/GuardMotion.ts` 同时为原生界面和 `tools/card-editor/guard-preview.js` 提供分片、时序、位移与受光计算。工坊「动效与交互 → 格挡锻成」使用 `assets/config/presentation/motion.json` 的 `guard`，色值来自 `assets/config/presentation/theme.json` 的 `layers.BattleControls`。耗尽时的碎片仍由「血条受击」控制。
- 本次构建排查同时发现，`EnemyIntent.cueAttack`、`cueOther` 是首领提示所需的两个条件分支。`assets/game/core/queries/EncounterQueries.ts` 将它们分别交给 `say`，使工坊能识别每个调用。文案表仅移除未引用的 `cueBonus`。第六回合实测先攻后非攻及相反顺序的提示均能显示。

## 复核

1. 运行 `npm run build:web`、`npm run check:workshop` 和 `npm run test:workshop`。通过 `node --test tests/guard-motion.test.cjs tests/authoring.test.cjs tests/vital-motion.test.cjs` 核对边界、叠加、过期和编辑参数。
2. 运行 `node tools/qa/guard-motion.cjs`。它只在独立浏览器上下文创建测试存档，不注入试演图形。核对两个职业、读档、快速连续出牌、减少动态、原盾复用与存档一致性。
3. 用 `FFMPEG_PATH` 指定 FFmpeg，执行 `node docs/designs/ui/guard-fx/record.cjs live`。录制以当前规则推导所受伤害并核对事件。原生录制入口只驱动出牌、结束回合和采样，未加载候选绘制脚本。需要手动试打时，在构建的游戏地址后加 `?seed=17&save=off&preview=encounter&enemy=b07`。
4. 选稿档案保留[三版同屏](../../../../output/designs/ui/guard-fx/compare.mp4)和[同帧定格](../../../../output/designs/ui/guard-fx/moments.jpg)。复录候选时，`GUARD_WEB_DIR` 需指向接入前的固定导出。按顺序运行同目录的 `record.cjs`、`board.cjs`、`check.cjs`，用 `serve.cjs 7490` 查看。旧版 `guard.js` 和 `study.json` 仅复现历史试演，不进入游戏与工坊。试演采用当时的敌方数值，和当前构建分开验收。

录像、截图和验证结果在 `output/designs/ui/guard-fx/` 与 `output/verification/guard-fx/`。归档目录为 `viking://~/resources/projects/the-end/designs/ui/guard-fx/release/`。
