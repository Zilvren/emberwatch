# Loop Maze · 行者桌案与营地评审

适用于 The end，2026-12-29。当前为候选试配，未接入正式游戏。请从 [standalone.html](../../../../output/designs/ui/camp-redesign-v2/standalone.html) 打开。按 `R` 或点屏幕上边缘的对照图标展开工具。标题屏图标在右上，营地在左上。

## 比较旅行物件

保留 Gemini 原画中已有的卷轴、地图、罗盘、手记、矿晶、星夜和桌布。两套新图都用旅行工具替换右下角的牌和骰子。生成时仅引用原桌案。评审页在同一镜头下叠放局部替换区和原画，窗景和左侧留白保持稳定。

| 按键 | 背景 | 观察重点 |
| --- | --- | --- |
| `4` | Gemini 原背景 | 查看原先的物件占比与桌面层次 |
| `5` | 黄铜望远镜 | 皮绳和镜筒贴着纸边，露出更多地形 |
| `6` | 旅行测绘包 | 深蓝卷袋、分规和铅笔呼应地图，保留近景的深色面积 |

按住 `D` 临时查看原图，松开回到所选背景。`[` 和 `]` 轮换背景。菜单位置与选项保持不变。查看[近景与全图对照](../../../../output/designs/ui/camp-redesign-v2/desk/desk-comparison.jpg)或[未经改动的 Gemini 评审页](../../../../output/designs/ui/camp-redesign-v2/original/standalone.html)。

## 比较菜单

按 `0` 看原菜单，`1` 看 A 留进度，`2` 看 B 仅菜单，`3` 看 C 短菜单。A 的职业和日期是示例。按 `L` 单独切换普通字标与回环连写。按 `H` 隐藏游戏界面，`G` 看灰度。[四档对照图](../../../../output/designs/ui/camp-redesign-v2/desk/menu-comparison.jpg)使用相同桌案。初始试配为测绘包、B 和回环字标，尚待选稿。

上下键选中菜单，回车或空格确认。继续探索进入营地，其他操作只显示预览提示。左右键切换标题和两处营地。营地内移动指针查看物件，按住 `Alt` 查看五处入口，`Tab` 依次聚焦，`Esc` 逐层关闭说明、工具栏或返回标题。此页不读取或写入游戏存档。

## 生成与复查

评审源文件为 `docs/designs/ui/camp-redesign-v2/index.html`。在仓库根目录执行 `node docs/designs/ui/camp-redesign-v2/check.cjs`，脚本通过 `tools/stage-art-review.cjs` 同步源码，在 `output/designs/ui/camp-redesign-v2/` 内打包、离线检查并生成 `desk/` 下的对照图。只打包可运行 `node docs/designs/ui/camp-redesign-v2/bundle.cjs`。

使用现有 `output/designs/ui/camp-redesign-v2/art/` 中的 `title-02-base.jpg`、`desk-spyglass.png`、`desk-survey.png`、`camp-01-pine.jpg` 和 `camp-02-chamber.jpg`。单文件版内嵌这五张画。当前工作区若缺少候选画稿，可从同一轮的单文件版取回。Chromium 支持局部叠放，未支持 CSS 蒙版的浏览器直接显示对应的完整候选画。脚本仅验证浏览器评审页，正式游戏和真机验收另计。

生成方式为内置 ImageGen。两幅新图的输入均为 `art/title-02-base.jpg`，完整提示词见[生成记录](../../../../output/designs/ui/camp-redesign-v2/desk/prompts.txt)。
