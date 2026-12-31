# The end · 双怪行动意图

2026-12-31 · 用户已确认中间的同款双剑，正式游戏已接入。攻击意图由 `tools/author-battle-hud.cjs` 读取 `art-source/ashen-labyrinth/interface/pile-swords.svg` 中的 draw 剑形。常态用 `frames.swords`，交锋时左右手柄共用 `frames.sword`，静止角度通过 `IntentMotion.intentPose` 获取。D1 运动参数不变。

2026-12-28 · 已确认并接入 D1 轻碰。所有敌方攻击意图共用同一组参数，一次攻击动作交锋一次。伤害、连击次数和命中时刻由原生战斗决定。准备和延迟意图保留原有图标。

[正式战斗录像](../../../../output/designs/ui/enemy-turn-intent/live/battle.mp4) · [验证结果](../../../../output/designs/ui/enemy-turn-intent/live/checks.json)

正式实现由 `GameDirector.enemyTurn` 传递起手与命中，`TideBattleLayout` 管理每个位置的意图，`IntentClash.ts` 只动画化双剑。原生和工坊 `tools/card-editor/intent-preview.js` 共享 `IntentMotion.ts` 的曲线、`motion.json` 的 intent 配置和 `battle-hud.json` 图集。局部重建用 `node tools/author-battle-hud.cjs --sword-only`，同时更新静态双剑与交锋单剑。只读校验用 `node tools/author-battle-hud.cjs --check-swords`，静态或动态剑图过期都会报错。实机检查首先运行这项校验。在最新 Web Desktop 导出上运行 `node docs/designs/ui/enemy-turn-intent/live.cjs`，从正常战场入口验证，关闭存档。若本地保留 D1 选稿逐帧记录，脚本会额外比较原生与选稿。

以下是历史评审记录。候选页独立运行，不改变正式游戏。

## 双剑交锋 · 2026-12-28

历史试稿见[六分之一速刃口特写](../../../../output/designs/ui/enemy-turn-intent/clash/close.gif)、[战场同屏](../../../../output/designs/ui/enemy-turn-intent/clash/comparison.mp4)和[四分之一速](../../../../output/designs/ui/enemy-turn-intent/clash/slow.mp4)。[D1 轻碰](../../../../output/designs/ui/enemy-turn-intent/clash/D1.mp4)仅拉开剑尖。[D2 交锋](../../../../output/designs/ui/enemy-turn-intent/clash/D2.mp4)向外展剑，交击后轻弹。[D3 重撞](../../../../output/designs/ui/enemy-turn-intent/clash/D3.mp4)加大开合与回弹。三个版本均保留伤害数字的位置、字号和命中时机。

`clash/swords.js` 读取项目 `battle-hud/metal.js` 的 04A 双剑矢量稿，取出一把完整剑的路径，创建两个独立的 Cocos 精灵。两把剑绕各自握柄转动，命中回调触发刃口相交和短闪，交点由两条剑身中线算出。参数独立保存在 `clash/study.json`。历史试打脚本仅在评审页加载。

按下方重录步骤执行前，在 PowerShell 先设置 `$env:INTENT_REVIEW='clash'`。完成 `board.cjs` 后再执行 `node output/designs/ui/enemy-turn-intent/clash/detail.cjs` 生成特写。启动服务时使用端口 7499。切回首轮使用 `Remove-Item Env:INTENT_REVIEW`。核验见[命中帧](../../../../output/designs/ui/enemy-turn-intent/clash/timing.json)与[试打记录](../../../../output/designs/ui/enemy-turn-intent/clash/checks.json)。

## 首轮 A、B、C

打开本机对照页，先看四版同屏，再选择单版看完整战场。切换版本保留播放位置。点击「鸦起手」「鸦命中」「蜥起手」「蜥命中」停在对应画面，方向键逐帧移动，空格播放或暂停。右侧试打按钮进入对应的独立场景，点结束回合即可看到两次敌方行动。关闭存档。

- [00 原版](../../../../output/designs/ui/enemy-turn-intent/base.mp4)保留当前行为。埋砂蜥接手时，已经行动的偷灰鸦头顶会短暂显示 0。
- [A 意图点亮](../../../../output/designs/ui/enemy-turn-intent/A.mp4)在原位置提亮放大双剑与伤害数字。
- [B 意图落下](../../../../output/designs/ui/enemy-turn-intent/B.mp4)起手上提，命中时下落、收小，视线从数字移向攻击者。
- [C 视线引导](../../../../output/designs/ui/enemy-turn-intent/C.mp4)保留行动者亮度，压暗另一只敌人和它的意图。名字与血条保持原样。

三版都在命中后收起已用的意图，下一轮再恢复。试稿仅改变可见元素，敌方回合的时长、数值和先后次序都由游戏决定。减少动态时沿用原生流程。

## 接入与重录

运行入口为 `assets/game/presentation/GameDirector.ts` 的 `enemyTurn`。试打脚本观察 `ActorPresentation.playAction` 的起手、命中和完成回调，在 `EnemyIntent` 的图标与数字子节点以及 `WhiteboxActor` 的模型贴图上试配。参数见本目录 `study.json`。试配仅随评审页加载。

已有最新 Web Desktop 导出时，在项目根目录依次运行以下命令。录制使用本机 Chrome 和 FFmpeg，后者可由 `FFMPEG_PATH` 指定。

```powershell
node tools/stage-art-review.cjs
node output/designs/ui/enemy-turn-intent/record.cjs
node output/designs/ui/enemy-turn-intent/board.cjs
node output/designs/ui/enemy-turn-intent/check.cjs
node output/designs/ui/enemy-turn-intent/serve.cjs 7498
```

[同步对照](../../../../output/designs/ui/enemy-turn-intent/comparison.mp4)和[四分之一速特写](../../../../output/designs/ui/enemy-turn-intent/slow.mp4)取自游戏录屏。四格标题只在对照视频出现。以 60 Hz 推进 Cocos，检查 [命中时刻](../../../../output/designs/ui/enemy-turn-intent/timing.json)、逐帧模型位移、生命、回合、输入锁定、意图值与首末状态。另见[桌面和横屏模拟触控检查](../../../../output/designs/ui/enemy-turn-intent/checks.json)。试打覆盖这对敌人的前两回合，未验证所有敌人或实体手机。
