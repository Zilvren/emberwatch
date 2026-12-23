# The end · 职业选择 UI 构图

2026-12-23 · 从[门外营地](../camp-gate-labels/index.html)进入[职业选择](index.html)。已选 C3-01 横排职业画册。左下职业切换沿用原 C 的方形头像、选中金边和顶部菱形。直接打开和从营地进入均默认横排，竖排仅留作对照。[C3-01 已接入四面骰主游戏](../camp-entry-live/desk-class.jpg)，角色暂用剪影。右侧保持固有遗物与说明，确认后显示[出发准备](../camp-entry-live/desk-entry.jpg)。

[用户参考](../camp-gate-study/selection-reference.png)仅取 UI 的位置关系。左侧职业名、短句和起始信息，中央全身展示，右侧固有遗物与说明，左下头像切换，右下确认职业。未沿用参考画面中的人物、技能、数值或背景。剪影只用于判断立绘占位，可隐藏。正式主角与怪物留到最后设计。

## C3 职业画册

- [C3-01 横排 · 已选](../../../../output/designs/ui/class-select/folio/relic/desk-C3.jpg) · [横屏](../../../../output/designs/ui/class-select/folio/relic/phone-C3.jpg)　大号宋体和细金线，职业短句下方合并显示生命与抽牌量。
- [C3-02 竖排 · 对照](../../../../output/designs/ui/class-select/folio/relic/desk-C3v.jpg) · [横屏](../../../../output/designs/ui/class-select/folio/relic/phone-C3v.jpg)　竖排职业名和短句，保留同一组操作区。

两版都把数字表格收成一行。右侧只留固有遗物与效果说明，点遗物查看详情。两版均不显示起始牌、牌组张数或查看入口。四个头像位置保持不变，原来的横向切换键和独立背景预览可继续使用。

## 早期对照稿

- [A 横条](../../../../output/designs/ui/class-select/desk-A.jpg) · [横屏](../../../../output/designs/ui/class-select/phone-A.jpg)　以色带和三块文字底板接近参考图，展示固有遗物及两张特色起始牌。
- [B 细线](../../../../output/designs/ui/class-select/desk-B.jpg) · [横屏](../../../../output/designs/ui/class-select/phone-B.jpg)　保留相同信息，去掉厚底板，沿用营地的暖字细线。
- [C 牌组](desk-C.jpg) · [横屏](../../../../output/designs/ui/class-select/phone-C.jpg)　右侧同时显示固有遗物和起始牌构成，点选再看具体效果。

每个角色记录独立关联 background 与 figure。暂未提供正式角色专属图，页面默认中性底色。试放背景只在当前页内存中使用本地图片，切换角色时各自保留，刷新即清除。另三个空位仅检查多职业的排布和切换，不代表最终职业数量、解锁规则或可用职业。确认职业只提示下一环节，不进入对局。

从仓库根目录运行 `node docs/designs/ui/class-select/data.cjs` 更新预览数据。读取 `assets/game/core/content/` 下的 suit-expedition.json、limits.json、starting-relics.json、starting-relic-art.json 与 four-suit-cards.json。魔术师为展示名，短句为试写。卡图和遗物使用项目原图集。正式游戏通过 `UiActionRouter.ts` 打开 `CampClassSelection.ts`，确认后由 `EntrySelection.ts` 和 `DepartureFolio.ts` 处理出发准备。

## 复核

`node docs/designs/ui/class-select/render.cjs` 复核 1440 × 900、844 × 390 下两版头像框与原 C 的位置、尺寸、边框和选中菱形。另检查 C3 不展示牌组、遗物详情、空位状态、独立背景切换、清除、隐藏剪影和确认反馈。未做手机真机或全流程游戏测试。
