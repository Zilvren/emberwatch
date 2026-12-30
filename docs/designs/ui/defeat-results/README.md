# The end · 战败与返营

2026-12-28 · B 已选并接入正式游戏。原版、A 和 C 保留作历史对照。

[满载回放](../../../../output/designs/ui/defeat-results/native/stack-and-inspect.mp4) · [双侧堆叠](../../../../output/designs/ui/defeat-results/native/full-piles.jpg) · [明细底部](../../../../output/designs/ui/defeat-results/native/full-bottom.jpg) · [大图](../../../../output/designs/ui/defeat-results/native/full-large.jpg)

主界面每侧 1～2 张平铺，3 张起叠放，最多绘制四层。叠放时只限制绘制的层数。明细使用 `CardBrowser` 按实际格位展示全部物资，保留重复牌及其拾取重量。点击单张放大，返回保留滚动位置。关闭明细返回结算，点击「返回营地」结束。

`assets/game/core/SurvivalGame.ts` 在战败时记录 `defeatLoot`，存入已有 v6 存档的可选字段。记录只用于展示。安全箱仍由原规则入库，返营清除记录。无此字段的旧战败档沿用原来的过场。界面和动作见 `DefeatScreen.ts`、`DefeatMotion.ts`，配置见 `motion.defeat`、`theme.layers.Defeat` 和 `texts.groups.Defeat`。

## 历史对照

[同步回放](../../../../output/designs/ui/defeat-results/comparison.mp4) · [静帧](../../../../output/designs/ui/defeat-results/board.jpg) · [原版](../../../../output/designs/ui/defeat-results/base.mp4)

| 方案 | 演出与信息 |
| --- | --- |
| [A 余晖收束](../../../../output/designs/ui/defeat-results/A.mp4) | 战场和敌人逐渐退后，沿用胜利页清单。鼠标指向或轻点明细行查看名称。 |
| [B 留牌与散牌](../../../../output/designs/ui/defeat-results/B.mp4) | 用游戏内物资牌表现去留。左侧保留亮度，右侧牌错开下沉。正式界面支持点击牌堆展开。 |
| [C 空场侧记](../../../../output/designs/ui/defeat-results/C.mp4) | 角色退场，右侧保留战斗现场和敌人，左侧依次出现物资名称与数量。 |

三版均只保留小号「返回营地」操作。鼠标、触屏或回车可返营。未添加音效或人物动作。录像按固定时间触发返营，交互页等待实际点击。

## 复核

`study.json` 设定星辉高台林间空地、物资和各版演出参数。试打用游戏物资接口配置一张安全箱物资卡与两张普通背包物资卡。通过规则推进至下一击致命，再由 `GameDirector.enemyTurn` 完成真实攻击。A、C 使用试稿脚本，B 保留游戏原生的结算与输入。物资入库、天数变化和返回由游戏处理，`results.js` 只在等待返营时显示明细。

```powershell
node tools/stage-art-review.cjs
node output/designs/ui/defeat-results/record.cjs
node output/designs/ui/defeat-results/board.cjs
node output/designs/ui/defeat-results/native.cjs
node output/designs/ui/defeat-results/showcase.cjs
node tools/qa/card-scroll.cjs
node output/designs/ui/defeat-results/check.cjs
node output/designs/ui/defeat-results/serve.cjs 7505
```

录制依赖 Web Desktop 导出、Chrome 及 FFmpeg。回放以相同的 60 帧时钟核对致命攻击、退场、悬停与返营，起止存档摘要和原版一致。另见 [交互检查](../../../../output/designs/ui/defeat-results/checks.json) 和 [关键帧](../../../../output/designs/ui/defeat-results/timing.json)。已覆盖桌面鼠标、浏览器横屏触控模拟及 B 版空背包与减少动态。正式版另见[满载、触控及存档复核](../../../../output/designs/ui/defeat-results/native/checks.json)。实体手机未验收。
