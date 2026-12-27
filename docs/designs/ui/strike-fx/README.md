# The end · 《打击》01B 疾切

2026-12-27 · 01 细锋和 01B 节奏已选，正式游戏已接入。用户要求每刀变换方向和位置，刀刃中点集中在一个圆内。半径的具体取值待用户看实机确认。美术口径见[项目规范](../../art-bible.md)，复核见[验收手册](../../art-validation.md#strike-fx)。

[六刀原速](../../../../output/designs/ui/strike-fx/series-live.mp4)　·　[慢放](../../../../output/designs/ui/strike-fx/details.mp4)　·　[同帧定格](../../../../output/designs/ui/strike-fx/series.jpg)　·　[全场录像](../../../../output/designs/ui/strike-fx/approved.mp4)

## 接入与调整

- `assets/game/presentation/effects/VitalTimeline.ts` 传递命中的来源牌。`GameDirector.ts` 仅为共用 B1 的有效扣血命中启动刀光。普通和升级版本均读取同一卡牌定义。瞄准、取消、其他牌、反击和读档本身不生成刀光。
- `assets/game/presentation/effects/StrikeMotion.ts` 计算刀路与轮廓。完全展开时，刀刃两端的中点落在以受击点为圆心的小圆内。取点同时变换极角与半径，对比全局上一刀及这个目标的上一刀，沿同一条线反向挥动仍算近似重复。跨回合保留序列，离开战斗清空各目标记录。序列只存在于表现层，不消耗游戏随机数。
- `StrikeFlash.ts` 用 Cocos Graphics 绘制，切屏和开启减少动态时清理。`tools/card-editor/strike-preview.js` 复用同一份计算。工坊的「动效与交互 → 打击刀光」可以预览单刀、连续六刀和慢放。半径比例、角度、宽度和时序读取 `assets/config/presentation/motion.json` 的 `strike`，色值读取同目录 `theme.json` 的 `layers.BattleControls`。
- 圆只用于约束中点。刀尖快进和尾锋回收仍按原时序移动。保留原来的出牌、飞牌、音效、受击动作和伤害结算。

## 在本机复核

1. 运行 `npm run build:web`，再运行 `node --test tests/strike-motion.test.cjs` 和 `node tools/qa/strike-motion.cjs`。后者使用隔离存档，验证两个职业、升级牌、快速切换目标、其他攻击和减少动态，并与纯规则执行的结局逐项比较。用 `npm run check:workshop` 和 `npm run test:workshop` 检查编辑、保存与回读。
2. 将 `FFMPEG_PATH` 指向 FFmpeg，执行 `node tools/stage-art-review.cjs`。依次运行 `node output/designs/ui/strike-fx/record.cjs`、同目录的 `release.cjs` 和 `check.cjs`。使用当前 Web Desktop 导出，或通过 `STRIKE_WEB_DIR` 指向同一版导出的固定副本。录像按 60 帧采样，不含音轨。历史选稿素材存在时才开放对照功能，重录实机无需这些素材。
3. 运行 `node output/designs/ui/strike-fx/serve.cjs 7489` 后打开[六刀试打页](http://127.0.0.1:7489/?scene=series&v=live)。点第 1～6 刀看各刀完全展开的同一时刻。用方向键逐帧，空格暂停。点击「进入实机试打」在关闭存档的场景下出牌。试演脚本只驱动操作并采样，界面与刀光由游戏绘制。
4. `study.json` 记录固定遭遇、初始样本与预期结果。仅六刀样本在手牌不足时补临时牌。工坊、游戏存档和牌组不写入这些演示数据。录像与实测数据保存在 `output/designs/ui/strike-fx/`，独立战斗验证在 `output/playwright/strike-motion/`。

归档为 `viking://~/resources/projects/the-end/designs/ui/strike-fx/release/`。早期粗细及节奏对照分别在同级的 `ivory/` 和 `swipe/`。
