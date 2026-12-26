# The end · 四面骰卡牌选稿册

2026-12-26 · 选稿已完成，本页保留第三批 B 组和第四至第十批的候选对照。以[用户确认清单](../../art-bible.md#suit-release)和[正式卡图](../../../../output/designs/ui/suit-release/index.html)为准。已确认的《稳守》C「三折纸壁」是本册的固定对照之一。

## 查看与选择

- 打开[选稿册](../../../../output/designs/ui/suit-completion/index.html)。点图片看大图，点版本名勾选，再点取消。00 取本次构建时的游戏图集，A 与 B 是供选择的两种构思或表现。14 彩头和 43 骤转的 C 版只修改原 B 的动作可见性。选择保存在本机浏览器。换浏览器或移动本地评审页前，可以用「查看选择」复制清单。
- 「全册速览」将已确认的原画与试稿并排。尚未选择的牌按 `suggestions.js` 提供一种搭配。没有勾选的建议不会进入已选清单，页面不会写入正式资源。
- 整卡与速览关闭战斗目标预览，显示基础费用和牌面效果。手机横屏与桌面战斗页使用同一战斗种子下的整批版本。敌人减伤、当令、条件与可用状态会反映在牌面上。手动勾选不会重绘战斗截图。
- [同类手牌](../../../../output/designs/ui/suit-completion/families.jpg)和[灰度手牌](../../../../output/designs/ui/suit-completion/families-gray.jpg)按视觉近似程度重新排牌。重点检查同一手里能否区别防御与稳守、刃环与快转、纸牌染色与抽取、换筹与返利。

## 源文件和试配

- `paintings.json` 记载所有候选的绘制提示。A、B 使用内置 ImageGen 将通用前缀与单个版本的场景指令拼接，按 `sources` 顺序使用 `art-source/ashen-labyrinth/suit-paintings/` 内对应名称的已选图作为编辑材料。20-A 保留 Gemini 已绘稿，来源是 `output/designs/ui/card-wave3b/art/20-A.png`，没有重新生成。两张 C 稿从各自的 B 稿编辑，使用 C 项中的 input 和完整的 scene。画面只画物件和动作，模板、帘布、费用、骰子与效果文字由游戏组件生成。
- 所有候选原画留在 `output/designs/ui/suit-completion/art/<编号>-<版本>.png`。评审脚本不会联网生图、改牌组、写存档或烘焙正式图集。全册使用 `assets/config/gameplay/four-suit-cards.json` 中的牌名与类型，通过制作表定位批次。
- 整卡使用 `docs/designs/ui/card-pilot/capture.cjs` 的 Pink/Cocos 手牌组件。种子 17，场景为薄壳螺和探路犬。桌面 1440 × 900，模拟手机横屏 844 × 390。每批对照 00、A、B 的整卡、九张混排、十张满手、四连重复和悬停抬牌。第 5、7 批增加 C，对应卡以外仍用 B。
- 三张成组的整卡末尾可能插入基础牌作参照。选稿页按牌号裁出该卡，点开查看完整组合。稀有度和规则呈现由原生组件控制，样本仅用于比较插画。

## 复核命令

从项目根目录执行。需要已有 Web Desktop 构建、候选原画、Chrome 和工程依赖。入口通过 `tools/stage-art-review.cjs` 将源码同步到输出目录后执行。先生成整卡与手牌，再生成缩略图、速览与跨批次手牌。

```sh
node tools/check-card-illustrations.cjs
node docs/designs/ui/suit-completion/capture.cjs
node docs/designs/ui/suit-completion/album.cjs --live
node docs/designs/ui/suit-completion/boards.cjs
node docs/designs/ui/suit-completion/families.cjs
```

只复核某一批时，给 `capture.cjs` 和 `boards.cjs` 传入批号，例如 `3` 表示第三批 B 组。重新渲染最初的 15 张参照时给 `album.cjs` 加 `--live`。00 保留当时的对照切片，缺失时从旧图集留档取材。试稿的本轮版本号不等同于早期评审页中的同名版本。

## 正式图集复核

构建 Web Desktop 后依次执行以下三条命令。正式模式从游戏图集取样，不注入候选贴图。它以制作表定位版本，与美术规范中的选择清单核对。若本机保有候选目录或 `output/designs/ui/suit-release/selection.txt`，还会与选中图片的指纹及原始清单交叉核对。

```sh
node docs/designs/ui/suit-completion/album.cjs --release
node docs/designs/ui/suit-completion/families.cjs --release
node docs/designs/ui/suit-release/check.cjs
```
