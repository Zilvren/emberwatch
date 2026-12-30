# The end · X 段连斩

2026-12-28 · 玩家攻击牌统一采用斩击的方向已确认，三段以上等速快切已接入，具体节奏待体验。参见[美术规范](../../art-bible.md)和[验收手册](../../art-validation.md#multi-strike)。

[同屏对照](../../../../output/designs/ui/multi-strike/grid.mp4)　·　[四分之一速](../../../../output/designs/ui/multi-strike/slow.mp4)　·　[调整前后](../../../../output/designs/ui/multi-strike/pace.mp4)　·　[八刀定格](../../../../output/designs/ui/multi-strike/moments.jpg)

## 节奏与结算

- `assets/game/presentation/GameDirector.ts` 和 `effects/VitalTimeline.ts` 按伤害来源和目标整理实际命中。按牌面类型识别攻击、王牌的攻击选择和普通伤害牌。`assets/game/core/systems/suits/SuitRuntime.ts` 显式标记被动伤害，防止开奖等额外效果再次挥刀。没有新增存档字段。
- `StrikeSeries.ts` 与 `BreakthroughMotion.ts` 共用单刀与双斩的轮廓，三段以上统一刀尖和尾锋的用时。末刀用粗细和亮芯强调，不额外停顿。`StrikeFlash.ts` 负责显示与释放。战士按总额结算的多段牌只补足视觉刀数，不分割伤害、护甲、数字或受击回调。
- 工坊「动效与交互 → 多段斩击」可以预览 2、3、5、8、12 段。三段起的间隔与时长倍率在 `assets/config/presentation/motion.json` 的 `breakthrough.seriesGap` 和 `seriesTime`，总时长沿用 `vitals.comboLimit`。工坊与游戏读取同一份配置与曲线。
- `study.json` 只描述试打条件。1 段用《打击》，2 段用《破局》，3 段以上用《满轮清算》。试演时调整此前满轮次数，牌的伤害和段数由游戏计算。另可试《同花绝杀》《三连拳》和《散牌飞掷》。26 是试打目标可承受的对照范围，正式游戏没有新增段数上限。

## 复录

1. 运行 `npm run build:web`、`npm run check:workshop` 和 `npm run test:workshop`。用 `node --test tests/strike-series.test.cjs tests/strike-motion.test.cjs tests/breakthrough-motion.test.cjs` 核对段数与时序。用 `node tools/qa/strike-motion.cjs` 和 `node tools/qa/breakthrough.cjs` 复核单段、双段的正式战斗。
2. 设置 `FFMPEG_PATH` 后执行 `node tools/stage-art-review.cjs`，依次用 Node 运行 `output/designs/ui/multi-strike/` 下的 `record.cjs`、`board.cjs` 和 `check.cjs`。可用 `SERIES_WEB_DIR` 指定 Web Desktop 游戏导出。若保留同条件首稿的 `before-speed` 目录，可额外运行 `pace.cjs`。
3. 运行 `node docs/designs/ui/multi-strike/serve.cjs 7497` 后打开[实机对照页](http://127.0.0.1:7497/)。录制与试打均使用 Web Desktop 游戏本身的刀光。试演入口临时设置手牌和战斗条件，不写入正式存档。录像无音轨。

证据位于 `output/verification/multi-strike/`。归档为 `viking://~/resources/projects/the-end/designs/ui/multi-strike/release/`。
