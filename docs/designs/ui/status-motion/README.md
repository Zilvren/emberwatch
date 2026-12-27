# The end · 战斗状态变化

2026-12-27 · B 错峰回落与 C 图形响应已接入 Pink / Cocos Web Desktop。现行画法见[美术规范](../../art-bible.md#战斗与其他界面)，实机证据见[验收记录](../../art-validation.md#status-motion)。

## 正式效果

[完整战场](../../../../output/designs/ui/status-motion/approved.mp4)　·　[局部慢放](../../../../output/designs/ui/status-motion/close.mp4)　·　[关键动作动图](../../../../output/designs/ui/status-motion/approved.gif)　·　[工坊预览](../../../../output/playwright/status-motion-studio/workshop-world/status-motion.png)

| 样本 | 要观察的动作 |
|---|---|
| [易伤与虚弱](../../../../output/designs/ui/status-motion/enemy-live.mp4) | 两次异色折射令易伤 2 → 4。烟幕令两只怪各获得虚弱，已有易伤右移。攻击时只有受影响的图标响应。次回合易伤减到 3 层并归位 |
| [战士力量](../../../../output/designs/ui/status-motion/hero-live.mp4) | 两次磨刀石令力量 1 → 2。打击造成 8 点伤害，拳头上提，力量保留 |
| [破局](../../../../output/designs/ui/status-motion/combo-live.mp4) | 第一击施加易伤，第二击时裂盾短暂张开。到期后退出。生命与伤害数字保持原结算顺序 |

## 运行与参数

- 游戏与内容工坊共用 [motion.json](../../../../assets/config/presentation/motion.json) 中的 `status` 分组。工坊入口是「动效与交互 → 状态变化」。可分别调整图标、层数、换位、退场和触发动作。
- [战斗事件](../../../../assets/game/core/state/CombatEvents.ts)只在运行时记录参与某一击的修正。[逐击时间线](../../../../assets/game/presentation/effects/VitalTimeline.ts)将事件归到实际持有者。不会将直接伤害或另一个目标的状态误作此次攻击加成。
- [状态曲线](../../../../assets/game/presentation/effects/StatusMotion.ts)供游戏与工坊共用。[原生状态栏](../../../../assets/game/presentation/effects/StatusStrip.ts)使用 C2 图集。每个持有者独立处理状态换位与退场，动画只作用在图形和读数上。减少动态或恢复存档时直接呈现状态。
- [试打入口](trial.js)在关闭存档的对局中准备临时手牌。种子为 17，使用现有双怪遭遇。[记录脚本](motion.js)只读游戏原生节点，不接管绘制。视频为静音采样。

## 复核

在项目根目录运行 `npm run build:web` 后，执行以下命令。

1. `node tools/qa/status-motion.cjs` 使用独立浏览器存档复核读档、弱化状态、目标和减少动态。相关规则与曲线测试见 [status-motion.test.cjs](../../../../tests/status-motion.test.cjs)。
2. `node docs/designs/ui/status-motion/record.cjs` 重录三组正式实机并检查状态与动作。若输出目录中保留了 B 版原始测试记录，还会逐帧比较战斗数值和操作。
3. `node docs/designs/ui/status-motion/release.cjs` 组合正式录像、动图和慢放。可通过 `FFMPEG_PATH` 指定 FFmpeg。
4. `node docs/designs/ui/status-motion/serve.cjs 7488` 启动[本地查看页](http://127.0.0.1:7488/?scene=enemy&v=live)。[直接试打](http://127.0.0.1:7488/play.html?scene=enemy)只使用正式版。

[四版对照](../../../../output/designs/ui/status-motion/compare.mp4)和各分版旧录像保留用于比较。A、B、C 的独立试配逻辑已撤下。重建历史对照时，将旧版录像与逐帧记录放回 `output/designs/ui/status-motion/` 后执行本目录的 `board.cjs`。制作正式录像与正常游戏构建都不需要旧版素材。

已核对 1440 × 900 桌面和 844 × 390 浏览器模拟横屏，未使用实体手机。正式证据存放在 `viking://~/resources/projects/the-end/designs/ui/status-motion/release/`，原选稿保留在上级目录。
