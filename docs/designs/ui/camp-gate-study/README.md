# The end · 营地外墙与物件摆位

2026-12-23 · 进入流程已确认，建筑与陈列为候选，尚未接入。 [交互对照页](index.html) · [用户提供的营地 Image 2](../../../../output/designs/ui/camp-gate-study/00.png) · [用户提供的选人构图](selection-reference.png)

## 营地到选人

多职业共用营地，点击「进入迷宫」之后再选择本次出发的职业。营地不预设魔术师的花色和四面骰标记。选人参考图的用途限于构图，左侧职业信息、中间角色全身、右侧玩法说明、底部职业切换与出发。人物形象、职业数量、界面文案、资源和数值均未确定。人物与怪物最后设计。

现有 `assets/game/presentation/ui/UiActionRouter.ts` 的 `openEntry()` 打开 `entry`，`assets/game/presentation/ui/EntrySelection.ts` 展示当前出发准备。选人逻辑尚未实现，难度和遗物与选人的具体页面关系另审。

## 本轮对照

- 00 保留用户原图。前四版沿用主要物件位置。星空、树林、湖泊是本轮构图参照，门外生态是否正式变更另审。
- [01 依山门楼](../../../../output/designs/ui/camp-gate-study/01.png) 双翼顺山延展，最接近原入口。[02 长墙尖门](../../../../output/designs/ui/camp-gate-study/02.png) 以墙柱递远表现横向尺度。[03 环形迷宫](../../../../output/designs/ui/camp-gate-study/03.png) 用一块大型浅浮雕识别入口。[04 层叠拱廊](../../../../output/designs/ui/camp-gate-study/04.png) 以折返墙体和多重拱门强调纵深，呼应选人参考的拱顶。
- 固定 04 作为物件对照底稿，外墙和摆位可分别选。[04A 两侧分置](../../../../output/designs/ui/camp-gate-study/04A.png) 天平移至左前，日志在右前，技能树移到台阶左边。[04B 共用长桌](../../../../output/designs/ui/camp-gate-study/04B.png) 日志与天平共桌，方尖碑后退。[04C 湖畔弯道](../../../../output/designs/ui/camp-gate-study/04C.png) 仓库和日志沿左岸，技能树和天平靠右，中央留出弯道。
- 概念图含临时文字和图标，重绘后局部位置与比例存在差异。后续制作须用独立背景与原生控件，复核 `assets/prefabs/screens/GateCampScreen.prefab`、`assets/game/presentation/ui/CampFraming.ts` 及 `GateCampLayout.ts` 的各画幅布局。

## 预览检查

在 1440 × 900 桌面与 844 × 390 横屏模拟下检查八张营地图的切换及每张五个入口的点选。选人只展示用户提供的构图图片。预览中的热区只核对各物件与文字的相对位置，不代表正式触控尺寸。未修改主游戏、正式资源或存档。
