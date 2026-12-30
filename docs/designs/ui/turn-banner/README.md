# The end · 回合交替

2026-12-28 · B 细线题签已确认并接入正式战斗。美术参照为 04A 细线界面和现有手牌用字。玩家和敌方题签均使用无菱形的渐细线，工坊复用同一套线形。

## 正式版

[实机录像](../../../../output/designs/ui/turn-banner/live/battle.mp4) · [正式版与选稿对照记录](../../../../output/designs/ui/turn-banner/live/capture.json) · [读档与输入检查](../../../../output/designs/ui/turn-banner/live/native-checks.json)

`assets/game/presentation/GameDirector.ts` 在玩家主动结束回合时通知 `ui/TurnBanner.ts`，最后一个敌人结算并释放操作后显示新回合。普通刷新、读档和同回合后续敌人不会重新触发题签。组件无输入监听，显示时间不参与结算。动效参数由 `motion.json` 的 turnBanner 管理，色板由 `theme.json` 的 TurnBanner 管理，标题和回合格式使用 `texts.json`。工坊和游戏共用 `effects/TurnBannerMotion.ts`。

运行 `node docs/designs/ui/turn-banner/live.cjs` 从正式导出录制，存在 B 稿的本地帧记录时一并比对。运行 `node docs/designs/ui/turn-banner/native-check.cjs` 检查连续过回合、读档和减少动态。两者都使用独立导出副本。

## 首轮试稿对照

[四版同屏](../../../../output/designs/ui/turn-banner/comparison.mp4) · [敌方提示](../../../../output/designs/ui/turn-banner/enemy.jpg) · [玩家提示](../../../../output/designs/ui/turn-banner/board.jpg) · [战场全图](../../../../output/designs/ui/turn-banner/full.jpg)

[00 原版](../../../../output/designs/ui/turn-banner/base.mp4)保持当前界面。[A 纯文字](../../../../output/designs/ui/turn-banner/A.mp4)用字距和淡入淡出强调交接。[B 细线题签](../../../../output/designs/ui/turn-banner/B.mp4)加两条渐细的金属线。[C 帷幕暗影](../../../../output/designs/ui/turn-banner/C.mp4)在字下铺一层横向墨色笔触。三版提示同样大小，位置和时间一致。敌方为偏冷的白色，玩家为象牙白，回合数从战斗状态读取。

## 试打与复核

在当前 Web Desktop 构建可用时，从仓库根目录依次执行以下命令。需要本机 Chrome 与 FFmpeg，可用环境变量 `FFMPEG_PATH` 指定路径。

```powershell
node tools/stage-art-review.cjs
node output/designs/ui/turn-banner/record.cjs
node output/designs/ui/turn-banner/board.cjs
node output/designs/ui/turn-banner/check.cjs
node output/designs/ui/turn-banner/serve.cjs 7500
```

在本机端口 7500 选择版本并按「试打」。试打仍使用原生导出，关闭存档，点「结束回合」可连续查看交接。评审层只在独立页面加载。点击时间点定位，方向键逐帧，空格暂停和续播。比较页复用同级 `enemy-turn-intent` 的同步播放器和原生录制方法。

`study.json` 集中管理候选参数。试打脚本 `trial.js` 观察 `assets/game/presentation/GameDirector.ts` 的敌方回合与操作解锁，使用 Cocos 原生文字和场景节点，显示时不拦截输入。进入敌方行动只提示一次。最后一次命中推进战斗回合数，等操作解锁、开始抽牌才提示玩家。当前试打场景未显示中央掷骰演出，保留画面中央区域。

[帧记录](../../../../output/designs/ui/turn-banner/timing.json)与[交互检查](../../../../output/designs/ui/turn-banner/checks.json)覆盖星辉高台双怪战斗，种子 17。鼠标和横屏模拟触控均核对了 B 版连续两次切换。尚未在实体手机上验收。
