# The end · 越肩战斗主角比例

2026-12-20。用户确认战斗越肩视角并选定 C 版，以原稿人物尺寸的 80% 作为后续构图基准。A、B 留作对照。此处记录静态构图，游戏接入另行验收。

[全景切换](index.html) · [左侧局部并排](../../../../output/designs/ui/battle-shoulder/compare.png) · [A 原图](../../../../output/designs/ui/battle-shoulder/A.png) · [B 90%](../../../../output/designs/ui/battle-shoulder/B.png) · [已选 C 80%](../../../../output/designs/ui/battle-shoulder/C.png)

## 对照方法

A 为用户上传的 1344 × 756 原始 PNG，未重新编码。B、C 同样输出 1344 × 756。以画面左下角为缩放中心，主角的头、面具、披风、身体、衣物、手和手持的小卡牌整体等比缩放。取左上角为原点时，画面中任一点 (x, y) 映射到 (s × x, 756 + s × (y − 756))。B 的 s 为 0.9，C 为 0.8。此锚点是本轮为保留披风贴边和控制变量而选取的制作参数。

通过内置 ImageGen 补出两幅共用图层，第一幅补人物遮住的石墙与地砖，第二幅补界面遮住的披风、腰包和裤腿。沿原人物轮廓分层，局部对齐石柱与台阶边线，只在需要补全的区域取用生成内容。其余可见人物细节取自原图。血条、体力、手牌和牌堆留在原屏幕坐标。

## 检查记录

- A 与输入文件逐字节一致。B 和 C 在人物原轮廓、新轮廓及接缝外没有像素差异。顶栏、右侧战场、左侧生命和格挡、体力表、抽牌堆和手牌保护区域逐像素比对通过。
- 并排图每栏截取原始全景左侧 660 × 756 像素，图内不叠字，三栏均与对应文件逐像素一致。独立全景可查看敌人、意图和结束回合的原位置。
- 离线评审页已检查 1920 × 1080、1440 × 900、1024 × 768、844 × 390、390 × 844 和 320 × 568 的排版、按键和切换。C 版静态构图已选。出牌动作、双敌和首领遮挡尚未在游戏内验收。
- 后续原生对照涉及 `assets/prefabs/actors/PlayerActor.prefab`、`assets/prefabs/screens/BattleScreen.prefab`、`assets/game/presentation/ui/BattleWindowLayout.ts` 和 `assets/game/presentation/ui/TideBattleLayout.ts`。本轮未替换这些资源。

## 图层补全提示词

两次编辑均以 A 为唯一输入。下列是中间补图的原始指令。三版全景使用相同的原始界面。

### 遮挡后的环境

```text
Use case: precise-object-edit. Production layer for a matched comparison of the user's original 16:9 illustrated dungeon screenshot. Image 1 is the edit target. Inpaint the area concealed behind the human and his HUD on the LEFT ONLY to make a clean background plate. Remove the entire human player, his head, cloak, body, legs, arm, hand and held card. Remove the overlaid left health bar, shield, round 3/3 meter, deck icon and bottom row of hand cards to reveal the original continuous environment. Behind him continue the SAME dim dungeon wall in perfectly aligned courses of block stone, the same left column base, narrow raised flagstone sidewalk and low curb receding toward the right, then dark worn flagstones at the bottom. Follow the visible stone joints, subtle warm orange bounce at the right edge of the wall, nearly black shadows at lower left. No objects or inventions in the cleared area, absolutely no new light sources, openings or decoration. Do NOT pan, zoom, change the camera, crop, modify the original illumination or color grade. Keep ALL already exposed architecture registered at the identical pixels, especially the column at x 11%, the pier at x 35% and the brazier centered at 44.5% width. Keep exactly the existing top HUD, brazier, dog, right-side UI and floor on the right as alignment references. Use the identical aspect ratio, original fine painterly outlines, softness and brushstroke scale. Do not redesign. One full bleed wide frame.
```

### 遮挡后的衣料

```text
Use case: precise-object-edit. Image 1 is the exact edit target, a flattened 16:9 painting with HUD. Make a clean actor plate BY REMOVING ONLY THE UI that covers the body of the human in the foreground. Erase the shield icon, the 36/50 red health bar across his back, the circular 3/3 medallion, the lower-left draw-pile graphic with text, and the four large hand UI cards along the bottom of the screen. Paint through ONLY these small covered areas to reveal the rest of the same navy cloak with uninterrupted diagonal folds, the dark worn belt with existing brown buckle and pouch, long muted purple tunic and dark trouser legs, and the floor behind them. IMPORTANT: the one little pale card actually held in his right hand must stay. Preserve the exact original large masked man, identical pose, brown-black hair strands, hand, face, arm wraps, costume, anatomy, silhouette, size, cropping, position, edge lighting, drawing style, same outlined painterly details. Fix every pixel outside the removed HUD as much as possible. Keep the original dungeon, fire, light, monster in its exact position and the entire top bar and right side unchanged. Match the existing dark palette meticulously. Camera completely locked, NO zoom, NO reframing, NO perspective change, NO shifted character, NO new elements or words. Output one widescreen full-frame image.
```

