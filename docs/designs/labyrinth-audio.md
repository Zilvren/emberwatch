# 焦土迷宫探索与战斗配乐

《The end》 · 2026-11-29 · Pink/Cocos Web Desktop

用户已确认直接接入游戏，制作范围限于新增声音。主界面和门前营地沿用原有环境声。以下编曲、音色和相对音量是本次制作版本，听感待玩家确认。

| 游戏时机 | 播放内容 | 原生资源 |
| --- | --- | --- |
| 进入焦土迷宫地图、搜刮奖励或休整 | 疏落的拨弦、低音拉弦和远处的敲响 | `assets/resources/audio/labyrinth-exploration.ogg` |
| 进入迷宫战斗 | 同一旋律加入手鼓和低音拨奏，按当前乐句位置在 0.65 秒内交叉淡化 | `assets/resources/audio/labyrinth-battle.ogg` |
| 开局手牌首次显示，或新回合手牌到手 | 一次短促的纸牌摩擦声，一手牌共用一次反馈 | `assets/resources/audio/draw-cards.wav` |
| 灰灯蛾入场 | 一组由远及近的扑翼声 | `assets/resources/audio/ash-moth-arrival.wav` |

两首原创配乐共用每分钟 75 拍、十二小节的结构，各循环 38.4 秒。紧贴纸面的摩擦声和扑翼的低频气流分别合成。声音从 Pink 的本地资源包读取，播放沿用现有 Web Audio 上下文和静音开关。营地、手记和失败阶段停止迷宫音轨。恢复进行中的存档时从当前阶段进入配乐，已经发生的入场和发牌保持已处理状态。

播放逻辑见 `assets/game/presentation/audio/LabyrinthAudio.ts`。场景入口见 `assets/game/presentation/GameDirector.ts`，设备激活、前后台和静音衔接见 `assets/game/presentation/audio/GameAudio.ts`。

制作源文件是 `art-source/ashen-labyrinth/audio/compose-labyrinth.py`。运行 `python art-source/ashen-labyrinth/audio/compose-labyrinth.py output/audio/labyrinth` 会生成 44.1 kHz 立体声 WAV 分轨和 25.6 秒的编排试听。运行时使用两首 Ogg Vorbis 配乐和两个短 WAV。音源制作独立于普通游戏构建。

原生回归场景是 `tools/browser-labyrinth-audio.js.txt`，运行命令为 `node tools/test-core-loop-browser.cjs browser-labyrinth-audio`。本次运行结果见 `docs/game-studios-evidence.json` 的 `labyrinthAudio20261129`。
