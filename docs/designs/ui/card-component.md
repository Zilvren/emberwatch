# 卡牌组件设计

- 项目：The end。
- 日期：2026-12-07，Asia/Shanghai（修订自 2026-12-06 短垂帘版、2026-12-05 竖签版、2026-12-04 草案与 2026-11-14 初稿）。
- 状态：焦土迷宫「全满画统一 × M1 极简双弦微菱拱（含前置条件菱形指示灯） × 去冗余类型分界线 × 原深墨文字区」正式实装版（已通过类型检查、单元测试、`web-desktop` 构建及双端实机核验）。
- 依据：用户 2026-12-07 反馈原透明抠图道具浮在黑底割裂且图文交界生硬，随后进一步精简掉繁复卷草与下半内框并选定 **M1 极简双弦微菱拱**，要求将中央菱形做成**局内前置条件触发指示灯**，同时**删除类型描述旁冗余的 `── ○   ○ ──` 分割线**，完整保留「统一古铜外框 + 垂帘颜色/造型双编码 + 原深墨文字描述区排版与底色」。
- OpenViking：`viking://~/resources/projects/the-end/designs/ui/card-component.md`；保存与回读记录见 docs/openviking-sync-status.json。

## 2026-12-07 · 全满画油画统一 × M1 极简双弦微菱拱精修实装

### 核心升级内容

1. **全量 79 张卡牌统一为焦土迷宫满画油画（消除抠图割裂感）**：
   - 将此前全部 17 件透明抠图/旧卡通贴图道具（15 件合成武器与材料：`打磨菜刀`、`精磨菜刀`、`屠龙宝刀`、`龙血`、`长木棍`、`废钢短刃`、`金属护板`、`粗制长矛`、`钢头长矛`、`盾矛`、`盾矛冲阵`、`盾矛护阵`、`磨刀石·一/二/三阶`；2 件物资卡：`旧麻绳`、`封装电池`）及 1 张通用迷宫物资卡（`supply_1`）全部重绘为与原 `illustrations.png` 同画风、同紫灰石龛 + 右上暖灯斜光的满画油画。
   - 打包扩充至 `assets/ashen-labyrinth/interface/illustrations.png`（`1128×1088`，8 行 × 6 列，共 55 项图集帧；原前 27 张油画与 35 个既有帧坐标像素级零改动，并补充 `rope`/`battery` 别名）。
   - `assets/ashen-labyrinth/interface/craft-items.png` 保持原样不动，继续供合成工作台透明道具图标使用。
2. **M1 极简双弦微菱拱（唯一分界线）+ 去除类型旁冗余分割线 + 适当压缩下半文字区（扩大油画视窗）**：
   - 在 `card-rarity.png` 区域 `(1280, 1312, 256, 188)` 仅保留用户选定的 **M1 极简双弦微菱拱**（纤细锻铜双轨 + 中央几何折拱与一枚镂空棱形 + 极小铆钉端头，零卷草、零下半内框线），并按用户决定**移除类型小字两侧的 `── ○   ○ ──` 分割线**，让 M1 成为图文区唯一清爽分界；展开详细说明（`expanded`）时随 `titleDividerNode` 自动隐藏不遮挡长文本。
   - **用户实拍参考同源风化暗岩板底（无底部发光，告别纯黑与合成感）**：直接从用户提供的暗灰石板参考中无损提取并无缝去字修复的纯实绘石板肌理（细密暗粉岩纸纹 + 左下/右下自然岩壁暗影轮廓，按用户反馈**去掉底部中央发光**保持整面沉稳均匀），1:1 烘焙至 `card-vellum.png`、`card-stock.png` 与 `card-rarity.png` 纸底层；同时将上半油画槽精准收束在 M1 双弦微菱拱后方（`230 / 340 = 67.65%`，[card-illustration.effect](file:///c:/Users/Knock/Desktop/The%20end/assets/ashen-labyrinth/interface/card-illustration.effect) 在 M1 下沿 `y = 227` 干净溶出至零透明），避免上部暗色虚化层糊暗下半文字石板，完整呈现细密石纹。
   - 按用户反馈适当压缩下半文字区：将 M1 双弦微菱拱整体下移 20 逻辑像素（由卡面 `57.1%` 移至 `62.9%`，上半油画槽扩展至 `272 / 340 = 80.0%`，`rulesStart` 同步下移至 `0.71`），保持宽裕排版宽度（`w - 28`），收紧标题（`y = -66/340`，`20.5px`）、类型（`y = -84.5/340`，`11.4px`）、主效果（`y = -0.322h / -0.354h`，`14.5px`）与副规则（`y = -0.3955h`，`13.2px`）的纵向节奏，让上半油画获得更充裕的展示空间且无底部裁剪或拥挤。
   - `card-illustration.effect` 保留镜像柔影延伸 + 17 采样双环高斯景深虚化与微弧形羽化溶出（上部 `80%` 无裁切完整呈现武器主体，虚化溶出区间微调至 `0.46→0.14` 与 `0.42→0.06` 贴合下移后的 M1 桥线），使油画自然滑过 M1 极简双弦微菱拱融入深墨文字区；`CardPresentation.ts`、`SupplyCardFace.ts` 与 Web 编辑页 `tools/card-editor/card-component.css` 1:1 对齐。
3. **M1 中央菱形 + 整卡外框呼吸发亮 · 局内前置条件触发指示（双端同步）**：
   - 在 `card-rarity.png` 闲置区 `(1280, 1504, 64, 64)`、`(1344, 1504, 64, 64)` 与 `(1408, 1504, 96, 96)` 分别烘焙两枚切面菱形晶石（`conditionUnmet` 暗冷铅灰暗槽 / `conditionReady` 沉灯暖金晶石与径向十字微芒）以及一枚 **9 宫格沉灯金辉呼吸光晕边框**（`readyBorderGlow`，32px 九宫格内边距），精确定位在 M1 中央菱形（`(128, 24.5) / (256, 188)`）与整卡古铜外框外缘。
   - 三态规则由领域层纯函数 `hasCardCondition`（`CardCatalog.ts`）与 `CombatRules.cardConditionState`（经 `SurvivalGame` / `GameReadModel` 暴露，同步 `CardViewModel.ts`）统一判定，涵盖全部 19 张条件触发牌：
     - `none`（无前置条件的普通/基础/物资牌）：M1 中央菱形保持 100% 镂空，外框无光晕。
     - `unmet`（有前置条件但尚未满足，含局外预览/奖励池/牌组查看默认态）：M1 菱形内嵌暗冷铅灰切面暗槽，外框保持沉稳古铜。
     - `ready`（局内满足触发条件且当前可打出）：M1 中央菱形点燃沉灯暖金晶石，**整卡古铜外框同步泛起暖金光泽并叠加九宫格沉灯金辉外圈呼吸脉动**（与中央菱形同频 `1.7s` 呼吸，由 `unmet → ready` 触发瞬间带 `0.28s` 弹性点亮与光晕爆闪；`reduced` 减动效模式保持静态高亮；若因体力不足等 `blocked` 则关闭边框呼吸光晕并将菱形降亮静态显示，避免误导）。
   - Web 卡牌工坊（`tools/card-editor/index.html`、`card-component.css`、`editor.js`）同步展示三态与呼吸金边（`.card-ready-aura`），无条件牌隐藏切换行且保持镂空，条件牌默认展示 `未触发 · 暗槽`，并在预览下方提供「前置条件：`未触发 · 暗槽` / `已就绪 · 沉灯金辉`」实时切换按钮；奖励池与 12 组模板页同步呈现条件牌暗槽。

## 2026-12-06 · 焦土迷宫「短垂帘 × 沉灯全画虚化分界」12 组基础模板实装

### 已确认的视觉与信息架构

- **4 类型 × 3 稀有度 = 12 组基础模板（严格双编码：全品级统一原图古铜外框，仅用垂帘颜色区分稀有度 × 垂帘造型区分类型）**：
  - **外框全品级统一**：全部 12 组统一使用设定原图提取的同一套手绘暖古铜金属双框（含四角内凹四分之一圆弧雕花 `R = 21.4`），**不按稀有度换框、不变色、不加额外装饰**。
  - **垂帘颜色区分 3 档稀有度（+ 类型小字微弱呼应）**：
    - **普通 `common`**：4 种造型垂帘统一**哑光烟灰铁布**（类型小字 `#aba39a`）。
    - **稀有 `rare`**：4 种造型垂帘统一**哑光雾青蓝布**（类型小字 `#96b8ce`）。
    - **罕见 `scarce`**：4 种造型垂帘统一**沉灯古金布**（类型小字 `#d6ba78`）。
  - **左上四类短垂帘造型专门区分卡牌类型（统一收束在标题上方，不侵入文案区）**：
    - 攻击：结布双尾帘
    - 技能：圆弧垂帘
    - 武器：短燕尾战旗帘（带稀有度金属卡扣条与燕尾滚边）
    - 物资：短束带布签（带稀有度金属束腰扣与弧形滚边）
    - 布面不叠印竖排文字，全部颜色随三档稀有度联动。
- **左上统一原图厚涂沉灯火 / 物资古铜环 + 可爱圆粗数字**：
  - 全部战斗牌统一复用同一枚原图油画感沉灯火 + 尖峰锻铁托座（体力不足时切换熄灰冷岩焰），物资牌统一左上角古铜圆环负重章；徽章中心压在 `y = +136/340`，无缝叠压在垂帘顶部（无空隙）。
  - 费用与负重数字统一采用 Windows DirectWrite 可命中的真圆粗体（`"Arial Rounded MT", "Arial Rounded MT Bold", "Comic Sans MS", sans-serif` + `isBold = true`）配 `2.0px` 深色描边与微阴影。
- **卡图下延光学虚化无缝融合 + 左上垂帘环境暗角 + 深墨炭底**：
  - `CardPresentation.ts` 与 `SupplyCardFace.ts` 将卡图槽位下延至 `h × 246/340`（`y = +44`，底沿贴齐 `y = -70.5` 的类型分界线），水平取景匹配 v7 文档（`keepX >= 0.77`、`panRight ~ 0.044` 右移避开左垂帘）。
  - `card-illustration.effect` 补充左上垂帘径向环境暗角 `drapeShade`（复刻预览稿 `drapeShadow`），并将有效画面映射在上部 `86%`，底部经 17 采样双环高斯光学虚化与连续暗化溶出（`shadow` + `bottomAlpha`）平滑融入深墨底；卡名采用柔和深暗投影与 `0.6px` 极细收边。
  - `card-paper.effect` 与 `card-vellum.png` 左右半区统一为与 v7 文档像素一致的深墨炭底（分界处约 `RGB(15,13,19)`、下方规则区约 `RGB(24,21,28)`，实机 WebGL 实测 `RGB(23,19,27)`，消除紫灰泛白）；`titleDivider` 采用 `1.5px` 极细古铜线与 `8:1` 等比正圆空心环（`ringOffset = 31`）。
  - 战斗牌双行规则（如 `造成 2 点伤害 / 施加 2 蚀血`）统一使用可读暖象牙色（`#e2dad0` / `#dad2c8`）紧凑双行排布，仅物资牌保留小号暗灰风味说明。
- **全量 79 张卡图绑定、桌面视口校正与卡牌 Web 编辑页同步**：
  - `CardPresentation.ts` 接入 `craftArt`（`craft-items.plist`）并补齐 11 个别名映射到实机图集，`HandCard.prefab`、`RewardCard.prefab`、`SelectableCard.prefab` 与 `SupplyBagPopup.prefab` 全部绑定完毕，79/79 张卡牌零缺图；透明道具抠图（`craft-items.png`）尺寸收束至 `0.64w` 并恢复 `card-vellum.png` 上半区柔和暗紫舞台光晕，避开右上角「可作为合成材料」标签；`cash`（`遗落旧币`）`frameType` 统一为 `supply`。
  - `WebViewport.ts` 与 `build-templates/web-desktop/index.ejs` 移除 `#GameDiv` 的 `width/height !important` 与 `cc_exact_fit_screen`，由 `body` flex 居中并交由引擎 `screen.windowSize` 按严格 8:5（16:10）整数同步 `#GameDiv` 与 WebGL 缓冲，在 `1280×800`、`1600×700`、`900×900`（`DPR = 1.25`）下实测零拉伸且首点一次命中。
  - 卡牌 Web 编辑页（`tools/card-editor/index.html`、`card-component.css`、`editor.css`、`editor.js`、`tools/card-editor-server.cjs`）同步接入游戏原生 `card-rarity.png`、`card-vellum.png`、`craft-items.png` 与 `card-back.png`，新增「12 组模板」页（3×4 实时矩阵 + 卡背）、主预览下方 12 组快速试穿条，并向全部普通卡与物资卡开放「稀有度（颜色）」属性编辑。
- **垂帘卡背**：`assets/ashen-labyrinth/interface/card-back.png`（`170×256`）实装对开暗帷幕与中央微光沉灯火样式。

### 原生实现与贴图路径

- 核心与内容：`assets/game/core/content/CardCatalog.ts`、`assets/game/core/systems/RewardRules.ts`、`assets/resources/data/cards.json`
- 卡面与表现：`assets/game/presentation/cards/CardViewModel.ts`、`assets/game/presentation/cards/CardPresentation.ts`、`assets/game/presentation/cards/SupplyCardFace.ts`、`assets/game/presentation/ui/RecipeCardView.ts`、`assets/game/presentation/platform/WebViewport.ts`
- 着色器与主题：`assets/ashen-labyrinth/interface/card-illustration.effect`、`assets/ashen-labyrinth/interface/card-paper.effect`、`assets/ashen-labyrinth/interface/theme.json`
- 原生贴图（严格保留既有 `.plist` 尺寸与 `.meta` UUID；`stamina-seal.png` 未改动以保护 `BattleScreen.prefab` 体力仪表）：
  - `assets/ashen-labyrinth/interface/card-rarity.png`（`2048×1600`：3 档古铜双框与暗纸底 + 12 枚 4×3 短垂帘 + 原图可出/熄灰沉灯火 + 物资古铜圆环 + 加宽留白空心环细线分界）
  - `assets/ashen-labyrinth/interface/card-stock.png`（`1920×600`）、`assets/ashen-labyrinth/interface/card-vellum.png`（`768×600`）、`assets/ashen-labyrinth/interface/weight-mark.png`（`256×256`）、`assets/ashen-labyrinth/interface/card-back.png`（`170×256`）

### 2026-12-06 验证记录（技术 / 视觉 / 认可分列）

- **技术通过**：`npm run typecheck` 通过；`npm run check:architecture` 通过（128 files / 324 edges / 0 failures）；`npm test` 218/218 全部通过；`npm run build:web` 18 秒构建成功（着色器 `effect.bin` 编译成功，0 TypeScript / 资源错误）；实机预览 `http://127.0.0.1:7457/?v=11` 零控制台与网络错误（50/50 请求成功）。
- **视觉观察**：实机战斗手牌（`投石`、`护住要害`）核查确认：4 类短垂帘收束在标题上方并与顶徽章无缝贴合、全部战斗牌统一原图厚涂沉灯火与可爱圆粗数字、`○ 攻击 ○` / `○ 技能 ○` 两侧空心环间距对称无拥挤、插画经双环下虚化平滑溶入统一暗烟熏纸底（无标题黑条与亮度断层）且保持完整构图比例、垂帘卡背正常生效、桌面 16:10 零拉伸零点击偏移。
- **用户最终认可**：基础设计方向与 12 组模板及排版过渡修正已按用户指示实装，待用户强刷新实机试玩最终确认。

---

## 2026-12-05 · 焦土迷宫「沉灯全画 × 哑光竖签」历史实装记录

### 已确认的视觉与信息架构

- **三档稀有度（低 → 高）**：由原四档精简为 `普通 (common)`、`稀有 (rare)`、`罕见 (scarce)`；原 11 张史诗并入稀有，原 3 张传说（`dragon_blood`、`dragon_slayer`、`ration_voucher`）并入罕见。
- **基底与外框**：哑光暗灰紫黑曜石卡底（`#221d2b` → `#16131c` → `#131119`，贴合 `illustrations.png` 阴影色域），外缘为全品级统一的**圆角暖古铜外框 + 45° 内切角古铜内微线**（去四边凸铆钉，无封闭肖像框，无写实 3D 金属噪点）。
- **全幅原画与明暗渐隐**：上半约 66%（`220 × 224`）使用实机 `illustrations.png`（或透明物资插画），经 `card-illustration.effect` 完成无变形水平 `object-fit: cover` 裁剪、顶部圆角遮罩与底部自然透明渐隐，与暗色阅读区无缝衔接。
- **能量徽标（左上）与负重环（右上）**：
  - 战斗牌左上角采用用户选定的**沉灯余火**（细长 S 曲线暗烟褐火身、底部暖焰心、锻铁**尖峰月牙托座**），配经典衬线数字（`Georgia`）。全品级 100% 统一暖烬色，绝不按稀有度变色以免误导低费/高费；仅体力不足/不可打出时切换为**熄灰冷岩焰**。
  - 物资牌右上角采用统一的大号哑光双环古铜负重章与衬线负重数字。
- **双编码哑光二维竖签（无图标、无星星）**：紧贴能量托座（战斗牌左上）或负重章（物资牌右上）下方，以**底部轮廓 + 竖排思源宋体两字类型文字**区分牌型，以**三档低饱和哑光金属色**区分稀有度：
  - **攻击**：锐锋尖尾签 + 竖排「攻击」
  - **技能**：切角平底签 + 竖排「技能」
  - **武器 / 能力**：双柱拱口签 + 竖排「武器」或「能力」（运行时动态文本）
  - **物资**：内凹票孔签 + 竖排「物资」
  - **稀有度配色**：普通＝哑光烟灰铁 · 稀有＝哑光氧化雾灰青 · 罕见＝哑光沉灯暗金（稀有与罕见附极细内嵌轮廓线）。
- **中部排版减负与分割线**：彻底移除卡名下方的冗余类型/稀有度副标题行；卡面中下部采用经典**思源宋体**（`"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif`），按「居中标题 → 极细渐变古铜水平分割线 → 效果正文（或物资价值） → 补充/风味说明」排布；长按展开详情时隐藏竖签与分割线，保持可滚动全文可读。

### 原生实现与贴图路径

- 核心与内容：`assets/game/core/content/CardCatalog.ts`、`assets/game/core/systems/RewardRules.ts`、`assets/resources/data/cards.json`
- 卡面与表现：`assets/game/presentation/cards/CardViewModel.ts`、`assets/game/presentation/cards/CardPresentation.ts`、`assets/game/presentation/cards/SupplyCardFace.ts`、`assets/game/presentation/ui/RecipeCardView.ts`
- 着色器与主题：`assets/ashen-labyrinth/interface/card-illustration.effect`、`assets/ashen-labyrinth/interface/theme.json`
- 原生贴图（严格保留既有 `.plist` 尺寸与 `.meta` UUID；`stamina-seal.png` 未改动以保护 `BattleScreen.prefab` 体力仪表）：
  - `assets/ashen-labyrinth/interface/card-rarity.png`（`2048×1600`：第 0/1/3 列存放统一古铜双框与暗黑曜石底，闲置的第 2 列 `x=1024..1536` 紧凑打包 12 枚竖签 + 可出/熄灰余火 + 古铜负重章 + 渐变水平分割线，运行时由 `CardPresentation` 切片并按纹理 `WeakMap` 缓存）
  - `assets/ashen-labyrinth/interface/card-stock.png`（`1920×600`）、`assets/ashen-labyrinth/interface/card-vellum.png`（`768×600`）、`assets/ashen-labyrinth/interface/weight-mark.png`（`256×256`）
- 网页工坊同步：`tools/card-editor/editor.js`、`tools/card-editor/card-component.css`

### 2026-12-05 验证记录（技术 / 视觉 / 认可分列）

- **技术通过**：`npm run typecheck` 通过；`npm run check:architecture` 通过（128 files / 324 edges / 0 failures）；`npm test` 218/218 全部通过；`npm run build:web` 构建成功（0 TypeScript / 资源错误）；实机预览 `http://127.0.0.1:7457/` 零控制台与网络错误。
- **视觉观察**：在 `1440×900` 实机浏览器检查战斗扇形手牌（可出与体力不足熄灰态）、物资奖励卡（`旧麻绳`）及本局牌组全尺寸卡面（`本局战斗牌` 10 张），确认圆角古铜双框、尖峰托座沉灯余火、哑光竖排文字竖签、思源宋体标题与渐变分割线均居中清晰、无遮挡无裁切，且左下角 `StaminaSeal` 仪表完好。
- **用户最终认可**：卡面设计要素（边框、竖签、宋体分割线及指定余火造型）已由用户在预览阶段选定；实机构建观感待用户试玩最终确认，全新卡背设计尚未定稿。

---

## 2026-12-04 · 焦土迷宫卡面评审草案（历史记录）

《The end》 · 视觉草案，三张卡的说明区背景已按玩家反馈统一并提亮，整体卡面待评阅。

参考《杀戮尖塔》的费用位置和类型层级，以及《炉石传说》的插画占比与边框材质。插画铺满上半张卡，牌名排在插画下沿，规则区使用深色底。战斗牌左上角显示体力，物资牌右上角用砝码显示负重，传说样卡采用细金边。

「投石」「护住要害」「封章补给券」的说明区共用亮度更高的暖灰渐变底和纸纹。渐变基色从 `#544B48` 过渡到 `#403B3C`。攻击、格挡和物资的类型标签及关键数字分别用暖橙、冷青和暖金。

当前设计稿为 `output/card-ui-draft/preview-v6.png`，1380×790，三张卡的稿件显示尺寸均为 300×446。像素检查确认三张卡的说明区空白区域取样一致。将来接入游戏涉及 `assets/game/presentation/cards/CardPresentation.ts`、`assets/game/presentation/cards/SupplyCardFace.ts` 和现有卡牌预制件。

[卡面设计稿](viking://user/default/resources/projects/the-end/designs/ui/card-face-draft/revision-6/preview-v6.png)

---

## 2026-11-14 · 初版基础组件规范（教学兼容参考）

### 视觉与信息

采用纸色、细灰棕线、灰橄榄与淡棕物品插画。主文字 #454238，次文字 #626650，风险文字 #8c5547；在纸色 #f2eadb 上的对比度分别约 8.41、4.97、5.01。面板边缘变化是固定几何，不在每帧随机生成。

卡牌按费用和资源单位、名称、类型、物品插画、关键词、关键效果、补充说明、状态及负重组织。卡面按固定字号保留简短信息，完整说明通过展开阅读；长名称保留全称，正面明确显示省略号，不靠持续缩字号填满。

费用数值与资源名独立。正式参考显示体力；兼容教学配置显示物资。非战斗卡不显示费用徽标；可配置但未填写的费用显示破折号并在完整说明中注明待配置，不显示为 0。

十种插画为攻击、躲避、刀具、强化躲避、修复、重击、挥砍、现金、绳子和电池。由内置 image_gen 生成，提示词和来源见同目录 JSON。图集工具只读取像素并输出切片元数据，不修改原图像素。

### 状态与交互

| 状态 | 表现与行为 |
| --- | --- |
| 普通 | 纸色、稳定细线，效果与负重可直接读取。 |
| 悬停 | 暖土黄边线，轻抬 12，缩放 1.025；减少动态效果时保留颜色反馈。 |
| 选中 | 较暖纸色和额外细边线，状态文字明确标注，不只靠颜色区分。 |
| 战斗内不可用 | 显示具体原因和风险色，插画降强调；正文仍保持可读。 |
| 完整说明 | 长按 0.45 秒展开，不触发出牌；说明可滚动，底部可收起。 |
| 小尺寸手牌阅读 | 保持原手牌占位，临时放大至标准卡面并摆正，放到本容器前层，避免斜着读小字。 |
| 拖动取消 | 目标未接收时回到原父节点、位置与角度；不改游戏状态。 |

### 组件结构

- `CardPresentation`：绑定显示模型、费用单位、关键词、状态、说明和原生动画。
- `CardInteraction`：悬停、长按、拖动、回弹，只发界面意图。
- `CardViewModel`：Cocos 与网页编辑器共用的语义模型，包含教学兼容适配和正式参考适配。
- `PaperPanel`：固定纸边几何与颜色，独立于规则。
- `HandPresentation`：手牌容器与排列，向交互组件提供上下文。
- `CardDesignReview`：独立的状态、长文本和十张参考卡预览，未调用游戏命令。

两份原生资源 `assets/prefabs/cards/HandCard.prefab`、`RewardCard.prefab` 复用这套组件。Motion 层由 AnimationClip 驱动，Visual 层由交互反馈驱动，避免悬停与打出动画争用同一个变换。

主要源码在 `assets/game/presentation/cards/`；主题在 `assets/resources/ui/theme.json`；图集在其 cards 子目录；正式参考在 `assets/resources/ui/card-reference.json`。

### 查看与边界

原生场景：`assets/CardDesignReview.scene`。运行 `npm run ui` 后打开 http://127.0.0.1:7462/；重新构建用 `npm run build:ui`。场景支持切换十种卡、展开说明和长文本检查。该页的控制按钮是原先评审工具；按钮组件另在 ButtonDesignReview.scene 中逐件设计，见 button-component.md。

当前手牌、奖励容器保持原有外部占位，角色造型与大小不因卡牌设计改变。其余 UI 组件按次序设计，现有 HUD、地图、背包等外观尚未统一。正式版运行规则、材料玩法与遗物/配方也尚未因展示参考而启用。

验证记录见 `docs/refactor-verification.json`。评审图位于本目录的 card-states.png、card-details.png；原始截图来自 Cocos 实际播放。
