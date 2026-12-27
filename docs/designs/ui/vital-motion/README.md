# The end · 血条反馈与手牌瞄准

2026-12-27 · 用户已选择 C 冲击与残影，明确未瞄准的手牌不套用敌方状态。两项均已接入 Web Desktop。

## 直接查看

[正式版《破局》录像](../../../../output/designs/ui/vital-motion/official.mp4)采用游戏自身的出牌、命中与血条表现。第一击消耗 2 点护甲并扣去 4 点生命，施加易伤，第二击扣去 6 点生命。录像为 60 帧静音采样。正式游戏音效沿用原设置。

[手牌预览对照](../../../../output/designs/ui/vital-motion/aim.png)来自鼠标实际拖牌。未瞄准时三张打击均显示 6。指向有易伤的偷灰鸦，只有当前牌显示 9。移到埋砂蜥上或取消时恢复。悬停怪物可查看其能力，拖牌时收起该提示。单怪和双怪都检查了这一规则。

[拖牌实机录像](../../../../output/designs/ui/vital-motion/aiming.mp4)从第一人称的手牌视角记录一次完整选择。拖动时当前牌依次显示 6、9、6，重新指向偷灰鸦后显示 9。打出后目标生命从 29 降至 20，余下两张打击各显示 6。可用同目录的 `record-aim.cjs` 复录。

## 试打与复核

从仓库根目录启动 `node docs/designs/ui/vital-motion/serve.cjs 7486`。本地入口 `/aim.html` 给偷灰鸦施加易伤，`/strike.html` 把已有的《破局》临时发到玩家手中。这两页只在关闭存档的临时战斗里准备测试条件，读取当前导出的游戏。顶部选择器和对照脚本不会注入正式战斗。

- `node tools/qa/vital-motion.cjs` 检查目标切换、手牌复原、转场、破甲、连击、敌方分段攻击和减少动态，输出在 `output/playwright/vital-motion`。
- `node docs/designs/ui/vital-motion/aim-board.cjs` 从上述实际截图排出手牌对照。重录正式版使用 `node docs/designs/ui/vital-motion/capture.cjs official`，由 `FFMPEG_PATH` 指定可用的 FFmpeg。
- `VitalTimeline.ts` 与 `VitalImpact.ts` 分别负责时间和绘制。伤害事件的逐击记录不写入存档。工坊在「动效与交互 → 血条受击」编辑同一份 `motion.vitals`。

## 选稿记录

[四版同帧与慢放](../../../../output/designs/ui/vital-motion/compare.mp4)和[血条特写](../../../../output/designs/ui/vital-motion/detail.mp4)是选稿前的独立试配。初版、A、B、C 的起点与结果一致。首版合计变化，A 即刻扣血，B 加入浅色残影，C 增加轻微冲击与护甲碎片。

旧版对照以归档录像为准。重新录制历史对照时，用 `MOTION_WEB_DIR` 指向接入 C 之前的 Web Desktop 导出，再运行本目录下的 `capture.cjs` 与 `board.cjs`。浏览器选稿页读取输出目录中的录像，临时导出与视频不进入正式资源。
