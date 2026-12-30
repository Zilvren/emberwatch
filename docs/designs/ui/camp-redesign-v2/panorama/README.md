# The end · 行者桌案到营地的全景对照

2026-12-29 · Loop Maze 视觉草案。三案均未选定，保留月轮正式资源和原标题评审页。依据为[全项目美术规范](../../../art-bible.md)及[验收手册](../../../art-validation.md#light)，场景设想见[设计草案](../../../loop-maze-title-and-camp.md)。

## 怎么看

[离线对照页](../../../../../output/designs/ui/camp-redesign-v2/panorama/standalone.html)默认显示建筑参照和三个候选的日景。点图放大，再点一次或按 Escape 返回。单张画面没有菜单、文案、入口标签或装饰图形。

| 操作 | 作用 |
| --- | --- |
| 0、1、2、3 | 显示月轮底图、悬崖观星阁、循环星盘室或旅人藏书室 |
| 左右键或横向滑动 | 保持当前光照切换画面 |
| N | 全组切换昼夜，放大后保持当前方案 |
| G | 切换灰度，复核轮廓 |
| 按住 D | 临时对照行者桌案的测绘包构图，松开恢复 |

## 本轮范围

玩家首先辨认通往迷宫的路线，然后找到日志、技能树、商店和仓库。蓝灰色大石面承托月轮圆拱，嵌线在门楣和轴承处收住。右侧开阔石阶通向星空回廊。左侧把天平、发光方尖碑、红绳手记和旅行箱错开摆放。手牌模板只用于明暗层次、布料受力与窄金属边。自然地貌参考 M3 和 A01，石材与门洞参考 B 月轮。桌案沿用地图、罗盘、卷袋、分规、手记和琥珀矿晶。

三张日景只比较窗廊的用途。A1 保留观景开间。A2 用一扇窗内的星盘托住微缩环台，注意它会不会被误当成第六处入口。A3 用书架和窄梯围住湖景，注意圆窗是否分走通道的视觉重点。夜景按相同构图单独试配。前一轮的斑驳石墙夜景仅留在 process 目录，未用作画风参照。星盘中间试稿也在该目录。

## 复查与证据

从仓库根目录运行 `node docs/designs/ui/camp-redesign-v2/panorama/review.cjs`。脚本通过 `tools/stage-art-review.cjs` 同步源码，再从 `output/designs/ui/camp-redesign-v2/panorama/` 读取六张 PNG、现役月轮两张底图和上级目录的测绘桌。单文件版内嵌九张原图，不请求外部资源。内置 ImageGen 的[输入与提示词](../../../../../output/designs/ui/camp-redesign-v2/panorama/prompts.txt)另存。

- [日景](../../../../../output/designs/ui/camp-redesign-v2/panorama/overview.jpg)和[夜景](../../../../../output/designs/ui/camp-redesign-v2/panorama/night.jpg)分别有[日间灰度](../../../../../output/designs/ui/camp-redesign-v2/panorama/grayscale.jpg)和[夜间灰度](../../../../../output/designs/ui/camp-redesign-v2/panorama/night-grayscale.jpg)对照。小图为 Chromium 844 × 390 横屏视口截图。
- `alignment.cjs` 以 A1 日景为基准，按原图像素在天平、碑身、手记、锁环、月轮和门槛处做局部边缘匹配。每处在横纵各 10 像素内搜索，结果写入 [alignment.json](../../../../../output/designs/ui/camp-redesign-v2/panorama/alignment.json)。只估计构图相对偏移，不定义热区。
- 正式营地位置与交互仍由 `assets/config/presentation/camp-presentation.json`、`assets/prefabs/screens/GateCampScreen.prefab` 和 `assets/game/presentation/effects/CampInstruments.ts` 管理。旧版位置不能直接套到候选图上。本轮未改游戏、工坊、存档或标题跳转，未做真机验收。
