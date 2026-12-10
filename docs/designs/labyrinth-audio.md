# 焦土迷宫探索与战斗配乐

《The end》 · 2026-12-09（更新抽牌音效） · Pink/Cocos Web Desktop

用户已确认直接接入游戏，制作范围限于新增声音与抽牌音效重做。主界面和门前营地沿用原有环境声。以下编曲、音色和相对音量是当前版本，听感待玩家最终确认。

| 游戏时机 | 播放内容 | 原生资源 |
| --- | --- | --- |
| 进入焦土迷宫地图、搜刮奖励或休整 | 疏落的拨弦、低音拉弦和远处的敲响 | `assets/resources/audio/labyrinth-exploration.ogg` |
| 进入迷宫战斗 | 同一旋律加入手鼓和低音拨奏，按当前乐句位置在 0.65 秒内交叉淡化 | `assets/resources/audio/labyrinth-battle.ogg` |
| 战斗中逐张抽牌（与灰白光束动画 1:1 同步） | 温润低频气垫（95–320 Hz）+ 暗哑布纸轻滑（255 → 680 Hz）+ 灰雾丝绒尾音（0.225 秒单张采样，1150 Hz 6 阶陡降低通、-5.51 dBFS 峰值，增益 0.19），连抽温和递增音高（0.88 → 1.00，不上探刺耳高频）并自左向右扫过声像 | `assets/resources/audio/draw-cards.wav` |
| 回合结束弃牌 / 洗牌回抽牌堆 | 复用同一暗暖轻雾采样进一步低通柔化：弃牌降调偏右扫入弃牌堆（780 Hz 低通，增益 0.15），洗牌三段轻刷自右向左（950 Hz 低通，增益 0.125） | `assets/resources/audio/draw-cards.wav` |
| 灰灯蛾入场 | 一组由远及近的扑翼声 | `assets/resources/audio/ash-moth-arrival.wav` |

两首原创配乐共用每分钟 75 拍、十二小节的结构，各循环 38.4 秒。扑翼的低频气流由 `compose-labyrinth.py` 合成；单张抽牌采样由 `render-draw-sfx.py` 独立合成（44.1 kHz 16-bit 立体声，75–1150 Hz 温润暗雾频带、-5.51 dBFS 峰值，保留原生 `draw-cards.wav.meta` UUID）。声音从 Pink 的本地资源包读取，播放沿用现有 Web Audio 上下文和静音开关。营地、手记和失败阶段停止迷宫音轨。恢复进行中的存档时从当前阶段进入配乐，已经发生的入场和发牌保持已处理状态。

### 2026-12-09 抽牌音效重做与去重说明

- **根因修复**：原先 `LabyrinthAudio.update()` 在每回合自动触发旧版 `0.54s` 粗糙三连擦声，同时 `HandPresentation` 又按每张牌光束起飞节奏连续 4 次调用 `GameAudio.play('card-draw')` 播放原始白噪带通脉冲，造成双重音效叠加打架且音色干涩。
- **统一管线**：移除 `LabyrinthAudio.update()` 中的整手回合自动抽牌触发，改为由 `HandPresentation` 的逐张光束起飞时机（及“减少动态效果”模式下的新抽牌单次提示）统一经 `GameAudio.play('card-draw' | 'card-discard' | 'card-shuffle')` 路由至 `LabyrinthAudio.playCardSfx()`。`GameAudio.playPaperSound()` 仅保留为采样未就绪时的粉噪低通兜底。
- **播放逻辑**：见 `assets/game/presentation/audio/LabyrinthAudio.ts`、`assets/game/presentation/audio/GameAudio.ts` 与 `assets/game/presentation/cards/HandPresentation.ts`；场景入口见 `assets/game/presentation/GameDirector.ts`。

制作源文件为 `art-source/ashen-labyrinth/audio/compose-labyrinth.py`（配乐与扑翼）与 `art-source/ashen-labyrinth/audio/render-draw-sfx.py`（单张抽牌音效）。运行 `python art-source/ashen-labyrinth/audio/render-draw-sfx.py` 可直接复现 `assets/resources/audio/draw-cards.wav`。音源制作独立于普通游戏构建。

原生回归场景是 `tools/browser-labyrinth-audio.js.txt`，运行命令为 `node tools/test-core-loop-browser.cjs browser-labyrinth-audio`（已同步更新为逐张抽牌计数断言）。历史运行结果见 `docs/game-studios-evidence.json` 的 `labyrinthAudio20261129`。
