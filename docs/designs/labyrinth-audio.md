# 焦土迷宫探索与战斗配乐

《The end》 · 2026-12-09（首次版本） · 2026-12-11（抽牌与弃牌改用真实翻书页录音，移除洗牌声） · Pink/Cocos Web Desktop

## 2026-12-18 · 内容工坊接入

适用于 The end。已在本地工程接入[声音页](http://127.0.0.1:7460/sound)，听感仍待玩家确认。声音素材保持原样，`assets/config/presentation/sound.json` 统一管理已接入录音的映射、营火与配乐音量、交叉淡化、怪物入场触发、连续抽弃牌的音高与声像、备用合成声和短音效。`assets/config/presentation/motion.json` 提供抽弃牌节拍。播放器分别见 `assets/game/presentation/audio/` 下的 `CampfireLoop.ts`、`LabyrinthAudio.ts` 和 `GameAudio.ts`。网页的 `tools/card-editor/sounds.js` 支持单次、连续试听和停止。正式听感请进入原生试玩核对。下方原数值用于默认版本对照。

## 原始接入与默认听感

用户已确认直接接入游戏，制作范围限于新增声音与抽牌音效重做。主界面和门前营地沿用原有环境声。以下编曲、音色和相对音量是当前版本，听感待玩家最终确认。

| 游戏时机 | 播放内容 | 原生资源 |
| --- | --- | --- |
| 进入焦土迷宫地图、搜刮奖励或休整 | 疏落的拨弦、低音拉弦和远处的敲响 | `assets/resources/audio/labyrinth-exploration.ogg` |
| 进入迷宫战斗 | 同一旋律加入手鼓和低音拨奏，按当前乐句位置在 0.65 秒内交叉淡化 | `assets/resources/audio/labyrinth-battle.ogg` |
| 战斗中逐张抽牌（与灰白光束动画 1:1 同步） | 真实书页翻动录音的一次翻页（0.28 秒，高频滚降转折 4 kHz、强度 1.2，约 5 kHz 处 -1.4 dB、10 kHz 处 -4 dB，-5.51 dBFS 峰值，增益 0.156），连抽时逐张微调音高并在一串内递减音量 | `assets/resources/audio/draw-cards.wav` |
| 回合结束弃牌（与手牌离手动画逐张同步） | 同一段录音里的另一次翻页（0.28 秒，滚降转折 5 kHz、强度 1.0，约 5 kHz 处 -3 dB、10 kHz 处 -7 dB，增益 0.150），连弃时在一串内递减音量 | `assets/resources/audio/discard-cards.wav` |
| 灰灯蛾入场 | 一组由远及近的扑翼声 | `assets/resources/audio/ash-moth-arrival.wav` |

2026-12-11 起不再播放洗牌声：弃牌堆回抽抽牌堆时只保留光束与牌堆脉动的表现。

两首原创配乐共用每分钟 75 拍、十二小节的结构，各循环 38.4 秒。扑翼的低频气流由 `compose-labyrinth.py` 合成。抽牌与弃牌采样取自真实录音：aunrea 在 Freesound 发布的 “Book Page Flip”（编号 485954），许可为 CC0 1.0（公有领域，可商用，无需署名）。两段都是单次翻页，先渐强约 0.15 秒再落下，只做了截取、70 Hz 以下隆隆声滤除、高频滚降和首尾淡入淡出（44.1 kHz 16-bit 立体声，-5.51 dBFS 峰值，`draw-cards.wav` 保留原生 `.meta` UUID，`discard-cards.wav` 的 `.meta` 由制作脚本创建）。当前使用的音源是该录音 192 kbps MP3 预览的解码结果，换成原始 WAV 可获得略好的音质。声音从 Pink 的本地资源包读取，播放沿用现有 Web Audio 上下文和静音开关。营地、手记和失败阶段停止迷宫音轨。恢复进行中的存档时从当前阶段进入配乐，已经发生的入场和发牌保持已处理状态。

### 2026-12-11 抽牌与弃牌改为真实翻书页录音（已由用户确认接入）

- **决定**：用户要求抽牌和弃牌听起来像翻动书页。多版合成尝试都缺少真实纸声的高频，改为从公有领域的真实翻书录音中截取单次翻页。用户试听后选定 “真实录音 1（暗色）”，即下文的高频滚降强度 1.0；抽牌和弃牌使用同一处理。
- **不再播放洗牌声**：用户明确表示不需要洗牌音效。`HandPresentation` 的弃牌堆回抽动画不再触发声音，`GameAudio.playPaperSound()` 的兜底只保留抽牌和弃牌两种。
- **连发处理**：翻页声约 0.28 秒，连续发牌或弃牌时会互相重叠。同一串里的每一张比前一张轻 14%，并带很小的音高和声像变化，避免叠加成一片噪声。
- **音量**：接入时为抽牌 0.195、弃牌 0.187，与试听页里用户批准的那一档一致；随后用户要求降到 80%，改为抽牌 0.156、弃牌 0.150（增益 ×0.8，约 −1.9 dB），音频文件本身未改动。
- **抽牌再调暗（2026-12-11 同日）**：用户觉得抽牌仍然偏亮，只把抽牌的滚降改严（转折 5 kHz → 4 kHz、强度 1.0 → 1.2），5–10 kHz 能量降约 1.1 dB，频谱重心 3505 Hz → 3083 Hz；弃牌文件保持不变（逐字节校验相同）。两段现在明暗不同，这是刻意的：弃牌按要求更闷。

### 2026-12-09 抽牌音效重做与去重说明

- **根因修复**：原先 `LabyrinthAudio.update()` 在每回合自动触发旧版 `0.54s` 粗糙三连擦声，同时 `HandPresentation` 又按每张牌光束起飞节奏连续 4 次调用 `GameAudio.play('card-draw')` 播放原始白噪带通脉冲，造成双重音效叠加打架且音色干涩。
- **路由（2026-12-11 更新）**：`LabyrinthAudio.update()` 中不再有整手回合自动抽牌触发。抽牌由 `HandPresentation` 的逐张光束起飞时机（及“减少动态效果”模式下的新抽牌单次提示）经 `GameAudio.play('card-draw' | 'card-discard')` 路由至 `LabyrinthAudio.playCardSfx()`。`GameAudio.playPaperSound()` 仅保留为采样未就绪时的粉噪低通兜底。
- **播放逻辑**：见 `assets/game/presentation/audio/LabyrinthAudio.ts`、`assets/game/presentation/audio/GameAudio.ts` 与 `assets/game/presentation/cards/HandPresentation.ts`；场景入口见 `assets/game/presentation/GameDirector.ts`。

制作源文件为 `art-source/ashen-labyrinth/audio/compose-labyrinth.py`（配乐与扑翼）、`art-source/ashen-labyrinth/audio/render-card-foley.py`（抽牌与弃牌采样）和它读取的音源 `art-source/ashen-labyrinth/audio/source/book-page-flip-485954.wav`。运行 `python art-source/ashen-labyrinth/audio/render-card-foley.py` 可直接复现 `assets/resources/audio/draw-cards.wav` 与 `assets/resources/audio/discard-cards.wav`。原先合成抽牌的 `render-draw-sfx.py` 已被替换并删除。音源制作独立于普通游戏构建。

## 2026-12-17 真实输入回归

适用于 The end 本地 Web Desktop。沿用玩家调整的原始音频、逐张触发、变速和连续衰减参数。本轮只迁移测试入口。`tools/qa/card-foley.cjs` 和 `tools/qa/labyrinth-audio.cjs` 在独立浏览器上下文走种子 8 的 60 格地图，经过未知节点进入灰灯蛾遭遇。运行 `node tools/test-production-web.cjs foley` 和 `node tools/test-production-web.cjs music`，或使用 `npm run verify:web` 重新构建并完整复核。

常规动态效果下，实测开场 4 次抽牌、轮末 4 次弃牌、下轮 4 次抽牌。减少动态效果时，开场和下一手分别触发一次抽牌声。38.4 秒音乐循环、切换、静音后延迟加载、读档不重播、战败返营和胜利切回探索曲均有专门断言。技术通过不能代替听感认可。当前证据在 `docs/game-studios-evidence.json`，历史记录 `labyrinthAudio20261129` 与 `cardFoley20261211` 保留。

归档于 `viking://~/resources/projects/the-end/designs/labyrinth-audio.md`。
