# 星辉高台 · 六张俯视地图与配套战场

The end · 2026-12-26 · 首轮试配留档。用户已取消新探索图。六张俯视候选未接入，六张战场沿用同一层 M3 的地形分区，并已补上动效。见[实机验收](../../art-validation.md#highland-battles)。

[交互评审](../../../../output/designs/ui/terrace-atlas/index.html) · [六组总览](../../../../output/designs/ui/terrace-atlas/overview.jpg) · [路线与战场](../../../../output/designs/ui/terrace-atlas/preview.jpg) · [取景记录](../../art-validation.md#terrace-atlas)

## 六个地方

从 M3 可辨认的草坡、断岩、松林、双湖和中央环台取景。保留灰绿草地、靛蓝空气、青灰断岩和月光方向。玩家可以凭同一块岩脊、林线或远湖辨认来处。图中没有预画道路，点选评审页的「叠加路线」查看节点。

| 俯视图 | 主战场 | 从高处到地面 | 周边取景 |
| --- | --- | --- | --- |
| 白穗长野 | 风过花坡 | 西南白花沿草坡起伏，东北小平顶在地面视角露出轮廓 | 两翼林带用林间空地 |
| 双壁风隘 | 夹岩隘口 | 相向的板岩留出一道斜谷，走入谷底只能从缺口看见远山 | 崖肩用断崖草甸，两头可见林线 |
| 松烟湖谷 | 雾松北湖 | 西北林带围住深水，贴水的雾把松林倒影截成两段 | 林间空地覆盖林带，东缘岩坡用断崖草甸 |
| 孤松月湾 | 月白石滩 | 东南岸从草地过渡到干燥青石滩，湖心斜松是两张画的共同地标 | 离水稍远用星辉湖岸，内陆转入花坡、松林与岩丘 |
| 叠翠岩阶 | 环台石阶 | 从台脚仰望层叠的天然岩檐，岩缝中的紫花显示高度差 | 远端转入林间与断崖 |
| 凌星之巅 | 星辉台顶 | 站在受光草冠上俯望西北湖。低处薄雾和远山衬出高度 | 临边取断崖草甸 |

原图对照沿用 M3 底图。`baseline.json` 保留扩展前的三景配置供「看原有取景」使用。这里的扩展分区为首轮试配，运行时的分区见 `assets/config/presentation/terrace.json`。种子 2 的地表战斗可查看全部九景。

## 制作和复核

- 基准为 `docs/designs/ui/map-redesign/fine-v1/m3-clean.jpg` 和 `assets/resources/art/shoulder/` 下的 surface、slate-shelf、reed-bank。内置 imagegen 的原始提示及参照顺序见 [prompts.json](../../../../output/designs/ui/terrace-atlas/prompts.json)。六对候选均为 1672 × 941。凌星之巅俯视图制作时使用了台顶初稿，随后修订战场的草地边界。点击「台顶初稿」可回看。
- `atlas.json` 保存场景名与配对。`routes.cjs` 调用 `assets/game/core/content/ExtractionMap.ts` 第一层生成器，保留各节点、连接和事件。默认比例取自 `assets/config/presentation/terrace.json`。两张湖区图及台顶在评审中单独平移、缩放或倾斜投影。取景按位置粗分，湖水和崖外按手工划定的范围检查，具体边界仍需随选稿细化。
- `capture.cjs` 在 Pink/Cocos Web Desktop 构建中通过 `assets/game/presentation/actors/ShoulderBattle.ts` 的原生裁切比较构图。对照页使用同一对普通怪或同一首领，切换节点不改变截图里的遭遇。此页保留原静态对照，动效见[主游戏录像](../../../../output/playwright/highland/星辉高台-六处战场.mp4)。
- `review.cjs` 检查离线评审页的节点、三组种子、原画与截图、放大和原图对照。页面显示全图供检查，不模拟迷雾、石门授权或移动。点选不影响游戏进度。
- 在项目根目录依次执行 `node docs/designs/ui/terrace-atlas/routes.cjs`、`node docs/designs/ui/terrace-atlas/capture.cjs`、`node docs/designs/ui/terrace-atlas/review.cjs`。脚本由 `tools/stage-art-review.cjs` 同步到 `output/designs/ui/terrace-atlas/` 后运行。复现需要本地 Web Desktop 构建和 Chrome。新工作区可从 `viking://~/resources/projects/the-end/designs/ui/terrace-atlas/` 取回候选 PNG、first 系列初稿截图及提示集放入该目录。
