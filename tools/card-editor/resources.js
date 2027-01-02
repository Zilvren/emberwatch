import { ui, work, at, put, mutate } from './workshop.js';
import {
    $,
    esc,
    btn,
    link,
    select,
    textField,
    toggle,
    num,
    grid,
    sect,
    search,
    note,
    icon,
    tabs,
    modal,
    empty,
} from './forms.js';
import { face, suitPicture, professionTabs, magicianPortrait } from './faces.js';
import {
    assetUrl,
    battleKeys,
    battleTitle,
    crop,
    glyphs,
    mapIcon,
    mapModel,
    terraceLandscape,
    regionOverlay,
} from './terrace.js';
import { battleWindowLayout } from '/shared/battle-window.js';
import { shoulderHero, shoulderOpponent } from '/shared/shoulder-poses.js';
import composition from '/shared/shoulder-composition.js';
import atlas from '/shared/actor-atlases.js';
import { vitalFields, magicianFields, pickerFields, navigationFields } from './vitals-fields.mjs';
import { portraitFields } from './portrait-light-fields.mjs';
import { terrainMotion, terraceInterface } from './terrain-motion.mjs';
import { terraceControlCuts } from '/shared/terrace-layout.js';
import { fullGlowIndex, openFaceOffset, tiles as dieTiles } from '/shared/magician-readout.js';
import { battleHandSlots } from '/shared/card-motion.js';
import { suitSelectionFace } from '/shared/card-view.js';
import { SUITS } from '/shared/suit-cards.js';

const data = () => work.data;
const actorArt = () => data()['actor-atlases'];
const terrace = () => data().terrace;
const roster = () => data()['suit-enemies'].enemies;
const roomImage = (name) => assetUrl(actorArt().directory + '/' + name);
const interfaceUrl = (file) => '/studio-interface/' + encodeURIComponent(file);
const fieldPath = (i) =>
    i === 0
        ? 'terrace.battlefields.default'
        : 'terrace.battlefields.regions.' + (i - 1) + '.painting';
const roleNames = {
    'camp-gate': '进入迷宫',
    'camp-skills': '技能树',
    'camp-keeper': '遗物商店',
    'camp-warehouse': '仓库',
    'camp-journal': '日志',
};
const hudNames = {
    meter: '生命底线',
    blood: '血量',
    vitalShade: '生命数字衬影',
    swords: '攻击',
    sword: '交锋单剑',
    turn: '结束回合',
    intent: '意图',
    cards: '牌组',
    bag: '背包',
    map: '地图',
    settings: '设置',
};
const cards = () => data()['four-suit-cards'];
const sheet = (body, cls = '') => `<section class="sheet ${cls}">${body}</section>`;
const localURL = (file) => `<code class="asset-url">${esc(file)}</code>`;
function artButton(key, name, body, selected, kind = 'asset') {
    return `<button class="resource-tile" data-action="auth-asset" data-kind="${kind}" data-key="${esc(key)}" aria-pressed="${selected === key}">${body}<span>${esc(name)}</span></button>`;
}
function image(url, title, cls = '') {
    return `<img class="${cls}" src="${esc(url)}" alt="${esc(title)}" loading="lazy">`;
}
function options() {
    return Object.entries(roster()).map(([k, r]) => [k, k.toUpperCase() + ' · ' + r.title]);
}
export function monsterSprite(id, cls = 'monster-clip') {
    const [name, ...box] = actorArt().tiles[id];
    return crop(
        actorArt().directory + '/' + name,
        box,
        cls,
        `style="aspect-ratio:${Number(box[2])}/${Number(box[3])}" aria-label="${esc(roster()[id]?.title)}"`
    );
}
function opponentChoices() {
    const choices = options();
    for (const [a, b] of data()['suit-enemies'].pairs)
        if (roster()[a] && roster()[b] && !roster()[a].soloOnly && !roster()[b].soloOnly)
            choices.push([a + '+' + b, roster()[a].title + ' ＋ ' + roster()[b].title]);
    return choices;
}
function poseStyle(p, frame) {
    return `left:${((p.x + frame.width / 2 - p.width / 2) * 100) / frame.width}%;bottom:${((p.ground + frame.height / 2 + (p.clearance ?? 0)) * 100) / frame.height}%;width:${(p.width * 100) / frame.width}%;height:${(p.height * 100) / frame.height}%`;
}
function fieldPicture(name) {
    Object.assign(composition, structuredClone(data()['shoulder-composition']));
    Object.assign(atlas.tiles, structuredClone(actorArt().tiles));
    const frame = battleWindowLayout(1440, 900);
    const ids = ui.assetEnemy.split('+');
    const full = ui.showActors !== false;
    const warrior =
        ui.profession === 'warrior' ? data()['camp-presentation'].warrior.actorId : undefined;
    return `<div class="field-picture" data-backdrop="${esc(name)}">
        ${image(roomImage(name), battleTitle(name), 'scene-backdrop')}
        ${
            full
                ? `<div class="pose hero-pose" style="${poseStyle(shoulderHero(frame, warrior), frame)}">${warrior ? monsterSprite(warrior, 'warrior-hero') : image(roomImage(actorArt().player), '主角')}</div>
        ${ids
            .filter((id) => roster()[id])
            .map(
                (id, i) =>
                    `<div class="pose" style="${poseStyle(shoulderOpponent(frame, id, i, ids.length > 1), frame)}">${monsterSprite(id)}</div>`
            )
            .join('')}`
                : ''
        }
        <button class="btn outline" data-action="auth-asset" data-kind="show">${full ? '只看场景' : '显示角色'}</button></div>`;
}
function stageSelect() {
    const choices = opponentChoices();
    if (!choices.some(([k]) => k === ui.assetEnemy)) ui.assetEnemy = choices[0][0];
    return professionTabs() + select('构图对手', '@assetEnemy', choices, { value: ui.assetEnemy });
}
function portraitLighting(key) {
    if (ui.profession === 'warrior' || !data()['shoulder-lighting'].magician.scenes[key]) return '';
    const path = 'shoulder-lighting.magician.scenes.' + key + '.';
    return sheet(sect(
        '魔术师受光',
        note('只调整当前战场的魔术师背影。构图预览保留原色，运行游戏可查看受光效果。') +
        grid(...portraitFields.map(({ name, index, label, min, max, step }) =>
            num(label, path + name + '.' + index, min, max, { step, plain: true })
        )),
        link('全部参数', 'config', path + 'openSky.0')
    ));
}
function fieldGallery() {
    const order = battleKeys(),
        names = order.slice(0, -1);
    if (!order.includes(ui.fieldArt)) ui.fieldArt = order[0];
    const key = ui.fieldArt,
        index = order.indexOf(key),
        zone = terrace().battlefields.regions[index - 1];
    const opponent = stageSelect();
    let matches = [];
    try {
        matches = mapModel('all', key === 'depths' ? 2 : 1).nodes.filter(
            (n) => n.battle && n.painting === key
        );
    } catch {}
    const scene = data()['battle-breeze'].scenes[key];
    const selectRegion =
        key === 'depths'
            ? note('进入地下后统一使用此背景。')
            : select(
                  '分区使用的场景',
                  '@regionPainting',
                  names.map((n) => [n, battleTitle(n)]),
                  { value: key, hint: '选择其他场景将交换两处绑定，保留原有分区。' }
              );
    return `<div class="resource-intro"><div><h2>${esc(battleTitle(key))}</h2>${localURL('assets/resources/' + actorArt().directory + '/' + key + '.png')}</div>
        <div class="inline">${link(key === 'depths' ? '查看地下地图' : '在地图上定位', 'extraction', 'region/' + key)}${link('构图参数', 'config', 'shoulder-composition.single')}</div></div>
        <div class="asset-layout"><div>${fieldPicture(key)}
            ${note('按横屏构图预览主角和敌人的站位。场景风动、地面光照和战斗反馈由游戏渲染。')}
            <div class="resource-grid field-gallery">${order.map((n) => artButton(n, battleTitle(n), image(roomImage(n), battleTitle(n)), key, 'field')).join('')}</div></div>
            <div class="stack">${sheet(
                sect(
                    key === 'depths'
                        ? '地下 · 第 2 层起'
                        : !zone
                          ? '地表 · 默认区域'
                          : '地表 · 分区 ' + index,
                    `<div class="stack">${key !== 'depths' ? `<div class="field-inset">${terraceLandscape(terrace(), true)}${regionOverlay(key)}</div>` : ''}
                ${selectRegion}${Object.hasOwn(terrace().battlefields.titles, key) ? textField('场景名称', 'terrace.battlefields.titles.' + key) : note(key === 'depths' ? '地表和地下使用各自的图。' : '显示名沿用原画文件名。')}
                ${note('种子 ' + ui.mapSeed + ' · 对应 ' + matches.length + ' 个战斗节点')}
                ${zone ? link('编辑分区坐标', 'config', 'terrace.battlefields.regions.' + (index - 1) + '.polygons.0.0.0') : ''}${opponent}</div>`
                )
            )}
            ${
                scene
                    ? sheet(
                          sect(
                              '环境动效',
                              grid(
                                  ...['windSpeed', 'mistSpeed', 'motes', 'light']
                                      .filter((k) => typeof scene[k] === 'number')
                                      .map((k) =>
                                          num(
                                              {
                                                  windSpeed: '风速',
                                                  mistSpeed: '雾速',
                                                  motes: '微粒数',
                                                  light: '光照',
                                              }[k],
                                              'battle-breeze.scenes.' + key + '.' + k,
                                              0,
                                              k === 'motes' ? 1000 : 100,
                                              { step: k === 'motes' ? 1 : 0.01, plain: true }
                                          )
                                      )
                              ),
                              link(
                                  '全部参数',
                                  'config',
                                  'battle-breeze.scenes.' + key + '.windSpeed'
                              )
                          )
                      )
                    : ''
            }
        ${portraitLighting(key)}
        </div></div>`;
}
function chestSheetEditor() {
    const frames = terrace().relicSheet.frames;
    return `<div class="stack">
        ${textField('宝箱图集资源', 'terrace.relicSheet.resource')}
        ${num('地图宝箱尺寸', 'terrace.landmarks.size.relicChest', 1, 300)}
        ${Object.keys(frames).map(key =>
            `<div class="slot-focus"><div data-chest-crop="${esc(key)}">${mapIcon(key)}</div>
                <div><b>${esc(glyphs[key])}</b>${grid(...['左侧','顶部','宽度','高度'].map((label,i)=>
                    num(label, 'terrace.relicSheet.frames.' + key + '.' + i, i < 2 ? 0 : 1, 16384, {plain:true})))}</div>
            </div>`).join('')}
        ${note('裁区从图集左上角起算。地图和开箱面板分别使用一张正方形切片。')}
        ${link('调整宝箱投放','extraction','extraction.relicChest.title')}
    </div>`;
}
function mapGallery() {
    const t = terrace(),
        k = ui.assetSlot;
    const names = t.glyphs.map((name, i) => [i, i + 1 + ' · ' + (glyphs[name] || name)]);
    return `<div class="asset-layout"><div class="stack">
        <div class="resource-intro"><h2>${esc(t.title)}</h2>${link('打开地图', 'extraction')}</div>
        <div class="field-inset">${terraceLandscape(t)}${regionOverlay()}</div>
        ${localURL('assets/resources/' + t.background + '.jpg')}
        <div class="resource-grid glyph-library">${t.glyphs.map((name) => artButton(name, glyphs[name] || name, mapIcon(name), k, 'icon')).join('')}</div></div>
        <div class="stack">${sheet(
            sect(
                '地图底图',
                `<div class="stack">
            ${textField('地图名称', 'terrace.title')}
            ${textField('主图资源', 'terrace.background')}
            ${textField('低分辨率回退', 'terrace.fallbackBackground')}
            ${textField('林木图集', 'terrace.forest.atlas')}
            ${grid(toggle('远景树林', 'terrace.forest.far'), toggle('中景树林', 'terrace.forest.middle'), toggle('近景树林', 'terrace.forest.near'))}
            ${grid(num('全图缩放', 'terrace.overview', 0.25, 1, { step: 'any', plain: true }), num('迷雾浓度', 'terrace.fog.opacity', 0, 255, { plain: true }))}
            ${grid(num('横向半径', 'terrace.radii.0', 0.01, 0.5, { step: 0.001, plain: true }), num('纵向半径', 'terrace.radii.1', 0.01, 0.5, { step: 0.001, plain: true }))}
            ${link('路径与迷雾', 'config', 'terrace.routes')}</div>`
            )
        )}
        ${sheet(sect('地图界面',
            `<div class="field-inset" data-terrace-interface>
            <img alt="地图青石横栏" style="display:block;width:100%;opacity:${1-t.interface.transparency/100}" src="${esc(assetUrl(data()['battle-hud'].navigation.stoneRail))}">
            <div style="display:flex;gap:8px;align-items:center;justify-content:center">
              ${crop(t.atlas,terraceControlCuts.cameraPlate,'','width="72%"')}
              ${crop(t.atlas,terraceControlCuts.legendPlate,'','width="16%"')}
            </div>
            ${crop(t.atlas,terraceControlCuts.legendSheet,'','data-legend-paper width="145" style="display:block;margin:8px auto;filter:brightness(' + t.interface.paperBrightness + '%)"')}
            </div>` +
            grid(...Object.entries(terraceInterface).map(([path,{label,min,max,step,unit}]) =>
                num(label,path,min,max,{step,plain:true,meta:unit}))) +
            note('地图与战斗共用青石贴图，透明度独立调整。小屏倍率用于窄窗口和手机横屏。')
        ))}
        ${sheet(sect(
            '底画动效',
            grid(...Object.entries(terrainMotion).map(([path, { label, min, max, step, unit }]) =>
                num(label, path, min, max, { step, plain: true, meta: unit })
            )) + note('树冠摇曳控制树冠和侧枝摆幅，调为 0 保留静态树林。上方三个树林开关分别控制整层显隐。速度为 0 或系统启用减少动态效果时，地形与树木静止。湖岸薄雾与探索迷雾分开控制。'),
            btn('试放地图', 'play-terrain', 'play', '', 'outline')
        ))}
        ${sheet(
            sect(
                glyphs[k] || k,
                `<div class="slot-focus">${mapIcon(k)}${select('地标图集格位', '@glyphSlot', names, { value: t.glyphs.indexOf(k) })}</div>
        ${Object.hasOwn(t.landmarks.size, k) ? num('显示尺寸', 'terrace.landmarks.size.' + k, 1, 300) : ''}
        ${note('更换格位会交换两个标记。图集路径和切片由地图与工坊共用。')}${localURL(t.atlas)}`,
                link('切片配置', 'config', 'terrace.glyphs')
            )
        )}
        ${sheet(sect('遗物宝箱',chestSheetEditor()))}
        </div></div>
        <details class="sheet alternate-map"><summary>旧地图与雾气素材</summary>
          ${note('横屏和窄窗口都显示星辉高台。薄雾仍在使用，旧卷轴素材只供历史场景读取。')}
          <div class="image-set">${Object.entries(data().artwork.mapIcons)
              .map(([id, filename]) =>
                  sheet(
                      `<div class="plate-mini">${image(assetUrl(data()['media-directories'].icons + '/' + filename), filename)}</div>` +
                          select(
                              {
                                  scrollBg: '竖屏底图',
                                  fogCloud: '云雾',
                                  fogWisp: '薄雾',
                                  riftCrystal: '裂隙',
                                  moteGlow: '微光',
                              }[id] ??
                                  glyphs[id] ??
                                  id,
                              'artwork.mapIcons.' + id,
                              ui.authoring.media.icons.map((file) => [file.slice(0, -4), file])
                          )
                  )
              )
              .join('')}</div>
        </details>`;
}
function paintings() {
    const rows = cards(),
        active = rows.find((r) => r.code === ui.assetCard) || rows[0];
    const spec = data()['card-atlases'].paintings;
    const current = spec.sheets.find((s) => s.codes.includes(active.code));
    const paths = spec.sheets.flatMap((s, i) =>
        s.codes.map((code, j) => [
            code,
            s.name + ' · ' + (j + 1) + ' · ' + (rows.find((r) => r.code === code)?.name ?? code),
        ])
    );
    return `<div class="asset-layout"><div>
        <div class="resource-intro"><h2>编号卡牌插画 <small>${rows.length} 张 · ${spec.sheets.length} 套图集</small></h2>${search('assetSearch', '查找卡名、卡号、图集')}</div>
        <div class="resource-grid art-list" id="painting-list">${paintingList()}</div></div>
        ${sheet(
            `<div class="section-head"><h2>${esc(active.name)}</h2>${link('编辑卡牌', 'profession', active.code)}</div>
            <div class="large-painting">${suitPicture(active.code)}</div>
            ${localURL(spec.directory + '/' + current?.name)}
            ${select('插画格位', '@paintingSlot', paths, { value: active.code, hint: '交换两张牌使用的格位。普通和升级版共用原画。' })}
            ${link('分隔纹与骰子', 'config', 'card-atlases.divider')}`,
            'art-focus'
        )}
        </div>`;
}
function paintingList() {
    const q = ui.assetSearch.trim().toLowerCase();
    return (
        cards()
            .filter((c) =>
                [
                    c.name,
                    c.code,
                    data()['card-atlases'].paintings.sheets.find((s) => s.codes.includes(c.code))
                        ?.name,
                ]
                    .join(' ')
                    .toLowerCase()
                    .includes(q)
            )
            .map((c) =>
                artButton(
                    c.code,
                    c.code + ' ' + c.name,
                    suitPicture(c.code),
                    ui.assetCard,
                    'painting'
                )
            )
            .join('') || empty('未找到插画')
    );
}
function actors() {
    const id = ui.assetEnemy.split('+')[0],
        p = 'actor-atlases.tiles.' + id + '.';
    const field = battleKeys().includes(ui.fieldArt) ? ui.fieldArt : battleKeys()[0];
    return `<div class="asset-layout"><div>${fieldPicture(field)}
        <div class="resource-grid art-list actor-list">${options()
            .map(([k, name]) => artButton(k, name, monsterSprite(k), id, 'actor'))
            .join('')}</div></div>
        <div class="stack">${sheet(
            sect(
                roster()[id].title,
                `<div class="stack">${stageSelect()}${select(
                    '战场',
                    '@fieldArt',
                    battleKeys().map((k) => [k, battleTitle(k)]),
                    { value: field }
                )}
            ${localURL(actorArt().directory + '/' + actorArt().tiles[id][0])}
            ${select('交换角色形象', '@actorSlot', options(), { value: id })}
            ${grid(...['左侧', '顶部', '宽度', '高度'].map((name, i) => num(name, p + (i + 1), i < 2 ? 0 : 1, 16384, { plain: true })))}
            ${link('调整受光', 'config', 'shoulder-lighting.surface')}${link('单体与双怪站位', 'config', 'shoulder-composition')}</div>`,
                link('怪物机制', 'bestiary', id)
            )
        )}
        ${sheet(sect('战斗主角', textField('形象资源', 'actor-atlases.player') + localURL(actorArt().directory + '/' + actorArt().player)))}</div></div>`;
}
function campPainting() {
    const { plate, lighting } = data()['camp-presentation'];
    const [w, h] = plate.size;
    return `<div class="field-inset camp-plate">${image(interfaceUrl('camp-arches-' + lighting + '.png'), '营地')}
        ${Object.entries(plate.marks)
            .map(
                ([key, [x, y, width, height]]) =>
                    `<button data-action="auth-asset" data-kind="camp" data-key="${esc(key)}" aria-pressed="${ui.campAsset === key}" style="left:${(100 * x) / w}%;top:${(100 * y) / h}%;width:${(100 * width) / w}%;height:${(100 * height) / h}%">${esc(roleNames[key] ?? key)}</button>`
            )
            .join('')}</div>`;
}
function campAssets() {
    const key = ui.campAsset;
    return `<div class="asset-layout"><div>
        <div class="resource-intro"><h2>营地交互区域</h2>${link('营地功能', 'camp')}</div>
        <div id="camp-illustration">${campPainting()}</div>
        ${note('框线表示横屏交互范围。点击一处调整它的位置与标牌。立绘、摆件和其他画幅由原生节点合成。')}
        <div class="resource-grid field-gallery">${[
            ['行者桌案.png', '初始界面 · 测绘包'],
            ['回环字标.png', '初始界面 · 回环字标'],
            ['camp-arches-day.png', '白天'],
            ['camp-arches-night.png', '夜晚'],
            ['camp-storehouse.jpg', '仓库'],
            ['keeper-stars.png', '遗物商店'],
            ['skill-slate.png', '技能树'],
            ['skill-workbench.jpg', '日志'],
        ]
            .map(([file, title]) =>
                artButton(file, title, image(interfaceUrl(file), title), '', 'image')
            )
            .join('')}</div></div>
        <div class="stack">${sheet(sect('营地光照', select('进入营地时', 'camp-presentation.lighting', { day: '白天', night: '夜晚' }), link('环境动效', 'config', 'camp-presentation.breeze')))}
        ${sheet(
            sect(
                roleNames[key],
                grid(
                    ...['中心 X', '中心 Y', '宽度', '高度', '标牌 X', '标牌 Y'].map((name, i) =>
                        num(name, 'camp-presentation.plate.marks.' + key + '.' + i, 0, 8192, {
                            plain: true,
                            step: 'any',
                        })
                    )
                ) + note('以原画左上角为原点。'),
                link('桌面物件', 'config', 'camp-presentation.instruments')
            )
        )}
        ${sheet(sect('选人立绘', magicianPortrait(), link('角色资料', 'journey', 'magician')))}
        ${sheet(sect('初始界面', ['continue','new','settings','quit'].map((id,i) =>
            textField('菜单 ' + (i+1), 'texts.groups.TitleScreen.' + id)).join(''),
            link('桌案动效', 'motion', 'motion.title.crystalLight') +
            link('存档与提示', 'config', 'texts.groups.TitleScreen')))}</div></div>`;
}
function suitPickerSample() {
    const marks = data()['battle-hud'].magician;
    const {frames,resource} = marks.picker;
    const slots = battleHandSlots(SUITS.length,1120,{width:174,height:258},data().motion.cards);
    const side = marks.cellSize * marks.density;
    const index = dieTiles.badges + marks.badges.indexOf('chips');
    const token = crop(marks.resource, [index % marks.columns * side, Math.floor(index / marks.columns) * side, side,side], 'picker-token');
    return `<div class="suit-picker-sample" role="img" aria-label="花色选牌预览"
        style="--hover:${-marks.pickerHover/2.58}%;--time:${marks.pickerSeconds}s">
        ${SUITS.map((suit,i)=>{
            const {x,y,angle,scale} = slots[i];
            const selected = i === 0;
            const top=167-y+(slots[1].y || 0)-(selected ? marks.pickerLift : 0);
            const model=suitSelectionFace(suit);
            const painting=crop(resource,frames[suit],'painting picker-print');
            const html=face({id:model.id,profession:'magician'},{
                model, profession:'magician', hand:true, suitChoice:true, mark:suit, painting
            });
            return `<div class="${selected?'marked':'available'}"
                style="left:${50+x/7.4}%; top:${top/3.4}%; transform:translate(-50%,-50%) rotate(${-angle*(selected?.48:1)}deg) scale(${scale*(selected?1.035:1)})">
                ${html}${selected?token:''}</div>`;
        }).join('')}</div>`;
}
function hud() {
    const h = data()['battle-hud'];
    const marks = h.magician;
    const cell = marks.cellSize * marks.density;
    const light = openFaceOffset(1, marks.openLight);
    const glowCell = marks.fullGlowCell * marks.density;
    const glow = [fullGlowIndex(1,true,0),...[0,1,2,3].map(i=>fullGlowIndex(i,false,1,marks.openLight))];
    return `<div class="resource-intro"><h2>战斗界面图集</h2>${link('战斗界面参数', 'config', 'battle-hud')}</div>
        <div class="resource-grid hud-atlas">${Object.entries(h.frames)
            .map(
                ([
                    id,
                    box,
                ]) => `<button class="sheet" data-goto="config" data-target="battle-hud.frames.${esc(id)}.0">
        ${crop(h.resource, box.map(n => n * h.density), 'hud-clip', `style="aspect-ratio:${Number(box[2])}/${Number(box[3])}"`)}<span>${esc(hudNames[id] || data().texts.groups.BattleVitals[id] || id)}</span></button>`
            )
            .join('')}</div>
        ${sheet(sect('战斗导航',
            `<div style="background: url('${esc(roomImage(terrace().battlefields.default))}') top center/cover; overflow:hidden">
                <img style="display:block;width:100%;height:auto;opacity:${1-h.navigation.transparency/100}" src="${esc(assetUrl(h.navigation.stoneRail))}" alt="地表青石顶板">
            </div>` +
            grid(...navigationFields.map(([key, title, min, max]) =>
            num(title, 'battle-hud.navigation.' + key, min, max)
        )) + note('地表战斗的遗物和导航共用青石顶板。透明度只影响石板，图标和读数保持原色。')))}
        ${sheet(sect('生命条与状态', grid(...vitalFields.map(([key, title, min, max, step]) =>
            num(title, 'battle-hud.vitals.' + key, min, max, { step })
        )) + note('护盾偏移从血条中心量起。保持在半条宽度以外 16 至 32 个单位，避免挡住残血。虚弱和易伤直接显示图案与层数。')))}
        ${sheet(sect('魔术师 · 战斗骰与押注',
            `<div class="dice-art">${[13,17,dieTiles.current+1,light,light+5,light+10,light+7,28,24,31,dieTiles.loss].map(i=>crop(marks.resource,
                [i % marks.columns * cell, Math.floor(i / marks.columns) * cell, cell, cell],
                'suit-mark', 'style="width:48px;height:48px"')).join('')}</div>` +
            `<div class="dice-art" aria-label="四花齐亮 · 柔亮">${glow.map(i=>crop(marks.fullGlowResource,
                [i % 4 * glowCell,Math.floor(i/4) * glowCell,glowCell,glowCell],
                'full-suit-glow', 'style="width:64px;height:64px"')).join('')}</div>` +
            grid(...magicianFields.map(([key,title,min,max,step,meta])=>
                num(title,'battle-hud.magician.'+key,min,max,{step,meta}))) +
            note('红色裂筹显示尚未使用的亏损筹码。只要有亏损筹码就显示，清零后隐藏。悬停或按住可查看详情，点击不会押注。') +
            note('战斗骰在能量球上方，距离过小时自动留出间隙。单击展开或收拢，拖动查看各面。掷骰前先收拢，落定后保持合拢。单花当令只亮刻印，四花齐亮时整颗骰子同步渐亮和呼吸。峰值为 0 时关闭发光。')))}
        ${sheet(sect('魔术师 · 押注与前进选牌', suitPickerSample() +
            grid(...pickerFields.map(([key,title,min,max,step,meta])=>
                num(title,'battle-hud.magician.'+key,min,max,{step,meta}))) +
            note('黑桃演示选中。押注、前进、回拨及染色共用花色牌。染色和保留的目标直接在手中点选，暂时不能选的牌会压暗。'),
            link('调整主动押注倍率','journey','magician')))}
        ${sheet(sect('顶部渐隐 · 未使用青石顶板时', grid(num('不透明度', 'battle-hud.topFade.opacity', 0, 255), num('渐变层数', 'battle-hud.topFade.steps', 1, 1024))))}`;
}
export function dieAssets() {
    const die = data()['starting-relic-art'].four_suit_die;
    const tile = die.tileSize,
        side = tile - 2 * die.inset;
    return sheet(
        sect(
            data()['starting-relics'].fourSuit.four_suit_die.name,
            `<div class="dice-art">${die.faces.map((s, i) => `<div>${crop(die.resource, [(i % die.columns) * tile + die.inset, Math.floor(i / die.columns) * tile + die.inset, side, side], 'die-icon')}<b>${esc(s)}</b></div>`).join('')}</div>`,
            link('骰面切片', 'config', 'starting-relic-art.four_suit_die')
        )
    );
}
export const artPages = {
    rooms: fieldGallery,
    map: mapGallery,
    paintings,
    actors,
    camp: campAssets,
    hud,
};
export const assetTabs = [
    ['rooms', '战场'],
    ['map', '星辉高台'],
    ['paintings', '编号卡图'],
    ['actors', '角色与怪物'],
    ['camp', '营地'],
    ['hud', '战斗界面'],
];
export function resourceEdit(key, value) {
    if (key === '@assetEnemy') ui.assetEnemy = value;
    else if (key === '@fieldArt') ui.fieldArt = value;
    else if (key === '@paintingSlot') {
        const sheets = data()['card-atlases'].paintings.sheets;
        const a = sheets.find((s) => s.codes.includes(ui.assetCard)).codes,
            b = sheets.find((s) => s.codes.includes(value)).codes;
        const i = a.indexOf(ui.assetCard),
            j = b.indexOf(value);
        [a[i], b[j]] = [b[j], a[i]];
    } else if (key === '@regionPainting') {
        const order = battleKeys();
        const a = fieldPath(order.indexOf(ui.fieldArt)),
            b = fieldPath(order.indexOf(value));
        put(b, ui.fieldArt);
        put(a, value);
        ui.fieldArt = value;
    } else if (key === '@actorSlot') {
        const tiles = actorArt().tiles,
            id = ui.assetEnemy.split('+')[0];
        [tiles[id], tiles[value]] = [tiles[value], tiles[id]];
    } else if (key === '@glyphSlot') {
        const order = terrace().glyphs,
            i = order.indexOf(ui.assetSlot);
        [order[i], order[value]] = [order[value], order[i]];
    } else return false;
    return true;
}
export function refreshResources() {
    if ($('.suit-picker-sample')) $('.suit-picker-sample').outerHTML = suitPickerSample();
    for (const el of document.querySelectorAll('[data-chest-crop]'))
        el.innerHTML = mapIcon(el.dataset.chestCrop);
    if ($('#painting-list')) $('#painting-list').innerHTML = paintingList();
    if ($('#camp-illustration')) $('#camp-illustration').innerHTML = campPainting();
    if (ui.artworkTab === 'actors' && $('.field-picture'))
        $('.field-picture').outerHTML = fieldPicture(
            battleKeys().includes(ui.fieldArt) ? ui.fieldArt : battleKeys()[0]
        );
}
export function chooseAsset(kind, key) {
    if (kind === 'image') {
        modal(
            '营地原画',
            image(interfaceUrl(key), key, 'art-loupe') + localURL(key),
            '',
            'gallery'
        );
        return false;
    }
    if (kind === 'show') ui.showActors = ui.showActors === false;
    else
        ui[
            {
                field: 'fieldArt',
                actor: 'assetEnemy',
                camp: 'campAsset',
                icon: 'assetSlot',
                painting: 'assetCard',
            }[kind]
        ] = key;
    return true;
}
export function resourceSearch() {
    return [
        ...battleKeys().map((key) => ({
            title: battleTitle(key),
            key: 'field/' + key,
            page: 'artwork',
            symbol: 'image',
            group: '战场',
        })),
        ...assetTabs.map(([key, title]) => ({
            title,
            key: 'art/' + key,
            page: 'artwork',
            symbol: 'image',
            group: '资源',
        })),
    ];
}
