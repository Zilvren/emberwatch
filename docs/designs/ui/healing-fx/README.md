# The end · 战斗生命回复

2026-12-28 · A 血色回流＋C 轻脉动已接入。参见[美术规范](../../art-bible.md)和[验收记录](../../art-validation.md#healing-fx)。

[正式构建实机](../../../../output/designs/ui/healing-fx/live.mp4)　·　[局部半速](../../../../output/designs/ui/healing-fx/live.gif)　·　[四分之一速](../../../../output/designs/ui/healing-fx/live-slow.mp4)　·　[A、正式版与 C 同帧对比](../../../../output/designs/ui/healing-fx/release-compare.mp4)

## 运行与工坊

- `assets/game/presentation/ui/BattleVitals.ts` 只给玩家生命条挂接 `HealingFeedback.ts`。实际生命变化驱动表现，数字先落到结算值，红色填充随后到位。连续治疗从已显示的进度续接，受伤、切屏、恢复存档和减少动态终止旧表现。
- `assets/game/presentation/effects/HealingMotion.ts` 提供填充、亮边、数字与脉动计算。原生组件和 `tools/card-editor/healing-preview.js` 共用这些计算。工坊「动效与交互 → 生命回复」可以预览两次回复、连续出牌、接近满血和慢放，示意会读取当前草稿中的回复牌及生命上限。
- 时长、填充时间、数字放大、纵向增幅和亮边宽度取自 `assets/config/presentation/motion.json` 的 `healing`，色值取自同目录 `theme.json` 的 `layers.BattleControls`。本次将原 C 的纵向增幅调至三分之一。保留原生角色动作、音效、战斗结算与营火行为。
- 正式场景已解除对旧十字预制体的绑定。工坊引用校验现在支持带类型的文案函数参数和条件键，保留敌方意图提示。出招规划和回合投影的共用类型移至 `assets/game/core/content/EncounterTypes.ts`，接口从原入口继续导出，出招顺序沿用只读类型。

## 复核

1. 在项目根目录运行 `npm run build:web`、`npm run check:workshop`、`npm run test:workshop` 和 `node --test tests/healing-motion.test.cjs tests/authoring.test.cjs`。
2. 运行 `node tools/qa/healing-motion.cjs`，通过独立浏览器存档进入正式战斗，检查读档、普通和快速连用、生命上限、减少动态及最终存档。这个入口不加载候选绘制脚本。
3. 设置 `FFMPEG_PATH` 后运行 `node docs/designs/ui/healing-fx/record.cjs live` 和 `node docs/designs/ui/healing-fx/release.cjs`。运行 `node docs/designs/ui/healing-fx/serve.cjs 7494 --live` 可打开[正式效果试打](http://127.0.0.1:7494/)。样本脚本只负责临时初始伤势、两张已有手牌、操作及录像，实际特效由游戏绘制。可用 `HEAL_RELEASE_DIR` 指定正式导出。
4. [历史三案](../../../../output/designs/ui/healing-fx/preview.gif)保留接入前的 A、B、C。需要复录旧稿时用 `HEAL_WEB_DIR` 指向当时的游戏导出，依次执行同目录的 `record.cjs`、`board.cjs`、`check.cjs`。旧版 `healing.js` 只在历史试演页使用。

证据在 `output/verification/healing-fx-release/`，归档为 `viking://~/resources/projects/the-end/designs/ui/healing-fx/release/`。候选试演在同级 `study/`。
