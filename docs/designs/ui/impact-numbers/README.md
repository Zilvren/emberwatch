# The end · B 版伤害数字与连击

2026-12-27 · 已确认并接入 Pink / Cocos Web Desktop。现行画法见[美术规范](../../art-bible.md)，实机记录见[验收记录](../../art-validation.md#impact-numbers)。

## 查看效果

[完整实机录像](../../../../output/designs/ui/impact-numbers/current/approved.mp4)包含普通攻击、两次命中、快速追击、群攻、完全格挡、部分格挡。[慢放](../../../../output/designs/ui/impact-numbers/current/numbers.gif)只截取受击区域。[原选稿对照](../../../../output/designs/ui/impact-numbers/current/compare.mp4)保留三版，B 为本轮选择，A、C 留档。所有录像为静音采样，运行时音效保持原样。

用种子 17 和临时遭遇复现。手牌仅在本地关闭存档的样本中临时准备。伤害由真实出牌、格挡、敌方行动和护甲结算产生。正式版《破局》的两次伤害分别是 −4、−6，生命 17 → 13 → 7。紧接《打击》时再出现 −7。未生成蓝环。仅护甲图标在原位置碎裂，扣血浮字不带额外前缀。

## 实现与复核

- [动效参数](../../../../assets/config/presentation/motion.json)的 `numbers` 分组由运行时和工坊共用。颜色取自主题的 BattleControls。工坊入口为「动效与交互 → 伤害数字」。
- [布局与时间曲线](../../../../assets/game/presentation/effects/DamageNumberMotion.ts)按目标分配显示位置。每个实际受击对象单独排布。快速追击优先取第三个位置，挤满后仅回收该目标最早的一行。
- [原生浮字](../../../../assets/game/presentation/effects/DamageNumbers.ts)复用 FloatingText 预制体。受击时由自身时间曲线控制，普通提示仍由 FloatUp 播放。[GameDirector](../../../../assets/game/presentation/GameDirector.ts)在逐击事件到达时提交数字并在切屏时清理。
- [工坊示意](../../../../tools/card-editor/number-preview.js)只用示例数值演示单击、连击、追击与完全格挡，实际卡牌与战斗伤害另由游戏计算。工坊回归使用临时副本，校验写入与回读。
- 先运行 `npm run build:web`。随后运行 `node tools/qa/vital-motion.cjs two two-phone rapid group reduced receive finish down solo aim aim-phone` 核对实际数字、几何位置、瞄准、目标切换、减少动态与退场。
- 运行 `node docs/designs/ui/impact-numbers/record.cjs split fast single guard partial area` 录制六段正式画面，再运行 `node docs/designs/ui/impact-numbers/release.cjs` 合成实机录像。可通过环境变量 `FFMPEG_PATH` 指定 FFmpeg。
- 在本轮环境运行 `node docs/designs/ui/impact-numbers/serve.cjs 7487` 后，`/play.html?scene=split` 可直接试打正式版。试打脚本只读运行时浮字，不重画命中表现。首页为历史选稿对照，完整画面与试打 B 使用正式导出。
- 复查旧版对照需要本轮 A、B、C 原始录像和逐帧记录。将归档目录中各场景的同名视频与 JSON 放回 `output/designs/ui/impact-numbers/current/` 后运行 `node docs/designs/ui/impact-numbers/compare.cjs`。旧版试配逻辑已撤下，正式版不依赖历史素材。

归档目录为 `viking://~/resources/projects/the-end/designs/ui/impact-numbers/`。所有预览、截图、视频和测试记录仅放在 `output/`。
