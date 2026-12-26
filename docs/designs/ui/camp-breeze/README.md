# The end · 门外营地微风

2026-12-24 · 横屏主界面已接入，视觉待审。保留现有白天和夜晚两幅原画、五个入口的坐标及标注。白天仍为默认。未改变职业选择、物资、战斗数值、音频或存档。

[白天实机](../../../../output/designs/ui/camp-breeze/day.mp4) · [夜晚实机](../../../../output/designs/ui/camp-breeze/night.mp4) · [手机横屏模拟](../../../../output/designs/ui/camp-breeze/landscape.png) · [验证数据](../../../../output/designs/ui/camp-breeze/checks.json)

## 观察重点

- 白天看云影经过石阶、远处飞鸟间歇滑翔、山谷薄雾和湖面反射。夜晚看星光、湖面月色与草坡上方的微光。飞鸟是本轮白天的试配，尚未单独定稿。
- 方尖碑刻纹由根部向上渐亮。拱门深处有上浮的微粒和低处的薄雾，入口得到焦点时雾略微变亮。日志、天平和仓库只在指向相应入口时强调纸面或金属受光。
- 两段录像都在约 9 秒开始依次悬停技能树、日志、遗物商店、仓库和迷宫入口。对照页可按住看静态、切换昼夜、半速播放，播完停住。

## 工程与复现

- `assets/config/presentation/camp-presentation.json` 的 breeze 区段保存昼夜强度、拱门与碑文坐标、鸟群与草丛参数。`assets/resources/art/camp-breeze.effect` 在固定画面坐标中计算云影、湖面、薄雾、刻纹与物品反光。未偏移整幅底图的采样坐标。
- `assets/game/presentation/ui/GateCampLayout.ts` 让原画与动态层共用横屏取景。`assets/game/presentation/effects/CampAtmosphere.ts` 读取已有按钮状态并管理生命周期。`CampBreeze.ts` 负责材质和独立几何层。草根固定，飞鸟按振翅与滑翔交替运动，粒子出入渐隐。离开营地时停用，开启系统减少动态效果时还原静态画面。窄幅备用图保留原表现。
- `npm run build:web` 后通过 `npm run preview` 启动游戏。访问 `/?seed=17&save=off` 查看白天，追加 `&campLight=night` 查看夜晚。使用新浏览器环境。测试不会修改实际玩家存档。
- 将 FFmpeg 加入 PATH 或用环境变量 FFMPEG_PATH 指定可执行文件。执行 `node docs/designs/ui/camp-breeze/capture.cjs` 录制昼夜实机并检查横屏触控与入口。临时媒体保存在 `output/designs/ui/camp-breeze/`，视频仅录画布。重建本地对照页素材时也可从 `viking://~/resources/projects/the-end/designs/ui/camp-breeze/` 取回同名文件。
