import { artPages, assetTabs, dieAssets, refreshResources, resourceEdit } from './resources.js';
import { mapArt, mapModel } from './terrace.js';
import { vitalStage, vitalPreviewFrame } from './vital-preview.js';
import { numberStage, numberPreviewFrame } from './number-preview.js';
import { statusStage, statusPreviewFrame } from './status-preview.js';
import { strikeStage, strikePreviewFrame } from './strike-preview.js';
import { guardStage, guardPreviewFrame } from './guard-preview.js';
import { intentStage, intentPreviewFrame } from './intent-preview.js';
import { bannerStage, bannerPreviewFrame } from './turn-banner-preview.js';
import { DESK_HEIGHT, DESK_WIDTH, TitleMotion, dustOrigins, dustSize } from '/shared/title-motion.js';
import { dustSide, titleDustAtlas } from '/shared/title-dust-atlas.js';
import { drawTitleWindow } from './title-window-preview.js';
import { victoryStage, victoryPreviewFrame } from './victory-preview.js';
import { defeatStage, defeatPreviewFrame } from './defeat-preview.js';
import { healingStage, healingPreviewFrame } from './healing-preview.js';
import { dyeStage, dyePreviewFrame, inkLabel } from './dye-preview.js';
import { tooltipBody, tooltipHeading, tooltipLines, tooltipMetrics, tooltipStatus } from '/shared/tooltip-layout.js';
import { suitFace } from '/shared/suit-face.js';
import { printSuitCard } from '/shared/suit-cards.js';
import textSource from '/shared/texts.js';
import { ui, work, at, put, currentPath } from './workshop.js';
import {
    $,
    all,
    esc,
    icon,
    sprite,
    btn,
    action,
    link,
    num,
    select,
    tabs,
    note,
    heading,
    sect,
    grid,
    empty,
    search,
} from './forms.js';
import {
    face,
    frameId,
    frameName,
    picture,
    definitions,
    shapes,
    types,
    gradesFor,
    templateSample,
    modelFor,
    professionCards,
    professionTabs,
} from './faces.js';
import { parameter } from './distribution.js';
import { selectedLayout } from './card-layout.js';
import { careerStock } from './card-ownership.js';
import {
    CardDragMotion,
    battleHandSlots,
    handFanSlots,
    handRevealLift,
    quadraticBezierPoint,
    easeFlightProgress,
} from '/shared/card-motion.js';

const art = () => work.data.artwork;
const base = () => work.data;
const sheet = (body) => `<section class="sheet">${body}</section>`;
const frameList = () =>
    Object.keys(ui.art.paintings?.cards ?? {}).map((id) => [id, frameName(id) + ' · ' + id]);
function cardBindings() {
    const cards = base().cards.cards,
        defs = definitions();
    const frames = frameList();
    const list = Array.from(new Set([...Object.keys(art().aliases), ...cards.map((c) => c.id)]));
    const q = (ui.aliasFilter ?? '').trim().toLowerCase();
    return (
        list
            .filter((id) =>
                [id, defs[id]?.name, frameId(defs[id] ?? { id })].some((v) =>
                    v?.toLowerCase().includes(q)
                )
            )
            .map((id) => {
                const c = defs[id],
                    chosen = art().aliases[id];
                return `<div class="alias-row">
            ${picture({ id, art: c?.art, artKey: chosen })}
            <div><b>${esc(c?.name ?? id)}</b><small>${esc(id)}</small></div>
            ${select('默认图', 'artwork.aliases.' + id, [['', '按编号和备用图匹配'], ...frames], { optional: '' })}
            <span>${c?.artKey ? '卡面已单独指定' : chosen ? '使用别名' : '使用自动匹配'}</span>
            ${c ? link('卡牌', c.role === 'supply' ? 'supplies' : 'cards', id) : ''}
        </div>`;
            })
            .join('') || empty('没有匹配的绑定。')
    );
}
function skills() {
    const frames = frameList();
    return `<div class="image-set skills">${base()
        .camp.skills.map((s) =>
            sheet(`<div class="skill-illustration">${picture({ id: art().skillFrames[s.id] })}</div>
        ${select(s.name, 'artwork.skillFrames.' + s.id, frames)}`)
        )
        .join('')}</div>
    `;
}
export function artworkPage() {
    const tabsList = [
        ...assetTabs,
        ['relics', '遗物'],
        ['skills', '技能'],
        ['controls', '按钮与提示'],
        ['cards', '自定义卡图'],
    ];
    const tab = ui.artworkTab;
    let body;
    if (Object.hasOwn(artPages, tab)) body = artPages[tab]();
    else if (tab === 'skills') body = skills();
    else if (tab === 'controls') body = controlGallery();
    else if (tab === 'relics') body = dieAssets() + relicBindings();
    else
        body =
            sheet(`<div class="section-head"><h2>自定义卡牌与物资插画</h2>${search('aliasFilter', '查找绑定')}</div>
        ${note('单独指定的插画优先于默认绑定。「编号卡图」按卡号关联。共用牌的插画对所有职业同时生效。')}<div id="art-aliases">${cardBindings()}</div>`);
    return `<div class="collection-page resource-page"><div class="collection-tools">${heading('image', '资源', '', tabs('artworkTab', tabsList, 'segmented'))}</div>
        <section class="scroll-page" data-scroll="art-${tab}"><div class="page-limit asset-content">${body}</div></section></div>`;
}
const categories = {
    cards: '手牌与悬停',
    title: '初始界面',
    dye: '手牌染色',
    flight: '抽弃牌',
    resolve: '出牌展示',
    vitals: '血条受击',
    numbers: '伤害数字',
    status: '状态变化',
    strike: '打击刀光',
    breakthrough: '多段斩击',
    guard: '格挡锻成',
    intent: '双剑交锋',
    turnBanner: '回合交替',
    victory: '卡牌奖励',
    defeat: '战败结算',
    healing: '生命回复',
    camera: '地图操作',
    feedback: '提示与过场',
};
let raf = 0;
export function stopMotion() {
    cancelAnimationFrame(raf);
}
export function previewDesk(manual = false) {
    const canvas = $('#desk-atmosphere');
    if (!canvas || (!manual && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const settings = base().motion.title;
    if (Object.entries(settings).some(([name,value]) => {
        const {min,max} = ui.authoring.parameters['motion.title.' + name];
        return !Number.isFinite(value) || value < min || value > max;
    })) return;
    const scene = new TitleMotion(settings);
    const plate = canvas.parentElement;
    const context = canvas.getContext('2d');
    const painting = plate.querySelector('img');
    const atlas = titleDustAtlas();
    const tiles = document.createElement('canvas');
    tiles.width = atlas.width;
    tiles.height = atlas.height;
    tiles.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(atlas.data.buffer),atlas.width,atlas.height),0,0);
    const drawTile = (p,i,moving) => {
        const rect = atlas.frames[i];
        context.globalAlpha = moving ? p.alpha : 1;
        context.drawImage(tiles,rect.x,moving ? rect.movingY : rect.y,dustSide,dustSide,
            p.x-dustSize/2,p.y-dustSize/2,dustSize,dustSize);
    };
    const lights = scene.lights.map(light => {
        const dot = document.createElement('canvas');
        const radius = Math.ceil(light.radius);
        dot.width = dot.height = radius * 2;
        const ctx = dot.getContext('2d');
        const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
        for (let i = 0; i <= 12; ++i) {
            const t = i / 12;
            gradient.addColorStop(t, 'rgba(' + [light.r,light.g,light.b,(1-t*t)**3].join(',') + ')');
        }
        ctx.fillStyle = gradient;
        ctx.fillRect(0,0,dot.width,dot.height);
        return dot;
    });
    const bed = plate.parentElement;
    bed.onpointermove = event => {
        const r = bed.getBoundingClientRect();
        scene.point((event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height);
    };
    bed.onpointerleave = () => scene.point();
    let last = performance.now();
    function frame(now) {
        if (!canvas.isConnected) return;
        scene.advance((now-last)/1000);
        last = now;
        plate.style.transform = 'translate(' + scene.x*100/DESK_WIDTH + '%, ' +
            scene.y*100/DESK_HEIGHT + '%) scale(' + scene.overscan + ')';
        context.clearRect(0,0,DESK_WIDTH,DESK_HEIGHT);
        context.globalAlpha = 1;
        drawTitleWindow(context, painting, scene.night);
        scene.lights.forEach(({x,y,radius,alpha},i) => {
            context.globalAlpha = alpha;
            context.drawImage(lights[i],x-radius,y-radius,2*radius,2*radius);
        });
        dustOrigins.forEach((p,i) => drawTile(p,i,false));
        scene.dust.forEach((p,i) => drawTile(p,i,true));
        raf = requestAnimationFrame(frame);
    }
    stopMotion();
    raf = requestAnimationFrame(frame);
}
function motionParams() {
    const key = 'motion.' + ui.motionTab;
    const names = Object.keys(at(key));
    const fields = `<div class="fields">${names.map((k) => parameter(key + '.' + k)).join('')}</div>`;
    if (ui.motionTab !== 'victory') return fields;
    const opts = { step: 0.01, plain: true };
    return `${fields}<div class="section-head"><h3>漫山遍野</h3>${link('全部风动参数', 'config', 'battle-breeze.scavenge.windSpeed')}</div>
        <div class="fields">${num('风速', 'battle-breeze.scavenge.windSpeed', 0, 3, opts)}
        ${num('花簇摆幅', 'battle-breeze.scavenge.sway', 0, 3, opts)}</div>`;
}
function cardNotes() {
    const data = base();
    const list = professionCards();
    const sample = (ui.profession === 'warrior'
        ? templateSample('weapon')
        : list.find(c => c.code === 'B3')) ?? list[0];
    if (!sample) return note('当前职业没有战斗牌。');
    let items;
    try {
        if (sample.code) {
            textSource.groups = data.texts.groups;
            const card = printSuitCard(sample, false);
            const preview = ui.profession === 'magician' ? { suit: card.suit, onSuit: true, copies: 1 } : undefined;
            items = suitFace(card, { preview }, ui.profession).tooltips;
        } else items = modelFor(sample, data).tooltips;
    } catch (error) {
        return note(error.message);
    }
    if (!items.length) return note('这张牌没有悬停说明。');
    const m = tooltipMetrics(data.motion.cards, 900);
    const width = m.width - 2 * m.padding;
    const vars = { ...data.theme.layers.CardHoverTooltip };
    for (const key of ['width', 'padding', 'vertical', 'title', 'body', 'meta', 'status', 'leading', 'gap'])
        vars[key + 'Px'] = m[key] + 'px';
    const style = Object.entries(vars).map(([k, v]) => '--note-' + k + ':' + v).join(';');
    const copy = (text, size) => esc(tooltipLines(text, width, size));
    const rows = items.slice(0, data.motion.cards.tooltipCount).map(row => {
        const { inline } = tooltipHeading(row.title, row.meta, m);
        const body = tooltipBody(row.body, width, m.body, m.padding);
        const status = tooltipStatus(row.status);
        return `<div class="card-note">
            <div class="note-head${inline ? ' inline-meta' : ''}">
                <strong>${copy(row.title, m.title)}</strong>
                ${row.meta ? `<span class="note-meta">${copy(row.meta, m.meta)}</span>` : ''}
            </div>
            ${status ? `<div class="note-active${row.statusTone === 'unmet' ? ' unmet' : ''}">${copy(status, m.status)}</div>` : ''}
            <div class="note-copy" style="margin-right:${width - body.width}px">${esc(body.text)}</div>
        </div>`;
    });
    return `<div class="card-note-stack" style="${esc(style)}">${rows.join('')}</div>`;
}
function fan() {
    const { cards, flight, resolve, camera, feedback } = base().motion;
    const mode = ui.motionTab;
    if (mode === 'title')
        return `<div style="width:100%;aspect-ratio:16/9;overflow:hidden">
          <div style="position:relative;width:100%;height:100%">
            <img src="/studio-interface/行者桌案.png" style="display:block;width:100%" alt="行者桌案">
            <canvas id="desk-atmosphere" width="${DESK_WIDTH}" height="${DESK_HEIGHT}" style="position:absolute;inset:0;width:100%"></canvas>
            <img src="/studio-interface/桌案暗角.png" alt="" style="position:absolute;inset:0;width:100%;pointer-events:none">
          </div></div>`;
    if (mode === 'dye') return dyeStage(base());
    if (mode === 'vitals') return vitalStage(base());
    if (mode === 'numbers') return numberStage(base());
    if (mode === 'status') return statusStage(base());
    if (mode === 'strike') return strikeStage(base());
    if (mode === 'breakthrough') return strikeStage(base(), true);
    if (mode === 'guard') return guardStage(base());
    if (mode === 'intent') return intentStage(base());
    if (mode === 'turnBanner') return bannerStage(base());
    if (mode === 'victory') return victoryStage(base());
    if (mode === 'defeat') return defeatStage(base());
    if (mode === 'healing') return healingStage(base());
    if (mode === 'camera') {
        try {
            return `<div class="camera-preview"><div id="zoom-mini" style="transform:scale(${camera.zoom})">${mapArt(mapModel('opening'), 'opening', false)}</div></div>`;
        } catch (e) {
            return note(e.message);
        }
    }
    if (mode === 'feedback')
        return `<div class="defeat-preview"><span id="preview-curtain"></span><b id="preview-caption">${esc(base().texts.labels.defeat.Caption)}</b></div>`;
    const list = professionCards();
    if (!list.length) return note('当前职业没有战斗牌。请先在卡牌库配置所属职业。');
    const sample =
        ui.profession === 'warrior'
            ? ['attack', 'skill', 'weapon', 'skill'].map((type) => templateSample(type) ?? list[0])
            : ['B1', 'B2', 'B3', 'B4'].map((code) => list.find((c) => c.code === code) ?? list[0]);
    const docked = mode === 'cards';
    const height = docked && ui.profession === 'magician' ? 258 : (174 * 340) / 224;
    const poses = docked
        ? battleHandSlots(sample.length, 914, { width: 174, height }, cards)
        : handFanSlots(sample.length, 174, cards.spacing, 914, cards.fanCurve, cards.fanAngle);
    const showcase = mode === 'resolve';
    return `<div class="motion-stage${docked ? ' battle-hand' : ''}">
      ${(showcase ? [sample[2]] : sample)
          .map((card, i) => {
              const slot = poses[i];
              const x = showcase ? 0 : slot.x,
                  y = showcase ? resolve.centerY : docked ? slot.y : slot.y - 58;
              const scale = showcase ? resolve.scale : (slot.scale ?? 1);
              const raise = docked
                  ? handRevealLift(slot.y, height, cards.hoverScale, cards.hoverLift) / scale
                  : cards.hoverLift;
              const magnify = docked ? cards.hoverScale / scale : cards.hoverScale;
              return `<div class="fan-card" style="--x:${x};--y:${y};--angle:${showcase ? 0 : -slot.angle}deg;--scale:${scale};--raise:${raise};--magnify:${magnify};--speed:${cards.hoverTime}s;--dock-offset:${(cards.handReadOffset / 340) * 100}%;--dock-cloth:${1 - cards.handReadOffset / 340};--dock-text-inset:${(1 - (slot.textWidthRatio ?? 0.84)) * 50}%">
            ${face(card, { hand: docked })}</div>`;
          })
          .join('')}
    </div>`;
}
export function motionPreview() {
    const { cards, flight, resolve, feedback, camera } = base().motion;
    const mode = ui.motionTab;
    const actions = {
        title: [['ambient', '播放'], ['static', '静态对照']],
        cards: [['drag', '非指向牌拖动'], ['notes', '悬停说明']],
        dye: [['♠', '黑桃'], ['♦', '方片'], ['♣', '梅花'], ['♥', '红桃'], ['inspect', '红桃慢放']],
        flight: [
            ['draw', '抽牌'],
            ['discard', '弃牌'],
        ],
        resolve: [
            ['discard', '出牌'],
            ['equip', '装备'],
            ['exhaust', '消耗'],
        ],
        camera: [['zoom', '缩放']],
        vitals: [['double', '两次命中'], ['rush', '连续攻击']],
        status: [['row', '获得与换位'], ['use', '状态生效'], ['expire', '减层与消失'], ['tear', '赌单撕开'],
            ['chip-one','筹码一枚'], ['chip-pair','筹码双落'], ['chip-many','筹码八枚'], ['chip-slow','筹码慢放']],
        strike: [['single', '单次疾切'], ['streak', '连续六刀'], ['inspect', '逐刀慢放']],
        breakthrough: [['pair', '双斩'], ['3', '3 段'], ['5', '5 段'], ['8', '8 段'], ['12', '12 段'], ['inspect', '双斩慢放']],
        guard: [['sequence', '完整过程'], ['stack', '叠加'], ['absorb', '挡伤'], ['inspect', '慢放']],
        intent: [['single', '交锋'], ['inspect', '慢放']],
        turnBanner: [['sequence', '完整交替'], ['enemy', '敌方'], ['player', '玩家'], ['inspect', '慢放']],
        victory: [['scavenge', '搜刮'], ['list', '战利品'], ['single', '剩余一项'], ['picker', '战斗牌'], ['supply', '物资卡'], ['hover', '悬停']],
        defeat: [['small', '少量平铺'],['full','满载叠放'],['single','单侧叠放']],
        healing: [['sequence', '两次回复'], ['limit', '接近满血'], ['rush', '连用'], ['inspect', '慢放']],
        numbers: [
            ['single', '单击'],
            ['double', '两次命中'],
            ['rush', '追击'],
            ['guard', '完全格挡'],
        ],
        feedback: [['defeat', '过场']],
    }[mode];
    const message = {
        title: '移动鼠标查看桌案跟随。山谷雾分层流动，星光在原位闪烁。石墙和窗台的光尘沿用原画亮点。将速度设为零可单独关闭对应动效。',
        cards: `悬停 ${cards.tooltipDelay} 秒后最多显示 ${cards.tooltipCount} 个说明框。指向牌留在原位瞄准。非指向牌单击不出牌，向上拖至少 ${cards.dragPlayRise} px 且牌顶进入战场后松手出牌，拖回取消。`,
        flight: `连续四张 · 抽牌 ${(flight.drawTime + flight.drawSpacing * 3).toFixed(2)} 秒 · 弃牌 ${(flight.discardTime + flight.discardSpacing * 3).toFixed(2)} 秒`,
        dye: `墨滴在第 ${Math.round(base().motion.dye.duration * base().motion.dye.pulse * 1000)} 毫秒落印。墨色可在「界面主题」的手牌染色分组调整。`,
        resolve: `入场 ${resolve.enter} 秒 · 停留 ${resolve.hold} 秒 · 快速离场 ${resolve.quick} 秒`,
        camera: `初始 ${camera.zoom} 倍 · 最大 ${camera.zoomMax} 倍。图中为缩放示例。`,
        vitals: `逐击间隔 ${base().motion.vitals.hitGap} 秒。红线在命中时更新，浅色残影停留 ${base().motion.vitals.trailHold} 秒后收回。示意仅用于查看节奏。`,
        numbers: `普通 ${base().motion.numbers.number}，末击 ${base().motion.numbers.finisher}。每次命中后 ${base().motion.numbers.still} 秒开始淡出。示意数字不参与战斗结算。`,
        status: `获得、叠层与退场用错峰回落。实际生效时，断剑轻摆、裂盾张合、力量上提，持续 ${base().motion.status.trigger} 秒。`,
        strike: `打击和打击+共用。刀尖 ${Math.round(base().motion.strike.reach*1000)} 毫秒到位。刀刃中心围绕受击点变化，范围半径为目标基准尺寸的 ${+(base().motion.strike.centerRadius * 100).toFixed(1)}%。`,
        feedback: `完整过场约 ${(feedback.defeatFadeIn + feedback.captionIn + feedback.hold + feedback.captionOut + feedback.defeatFadeOut).toFixed(2)} 秒，减少动态效果时会跳过淡化。`,
        guard: '首次获得时三片合拢，叠加时两侧扣紧。挡伤后还有格挡才回弹。碎盾沿用「血条受击」设置。',
        intent: '普通攻击、重击和连击共用一次轻碰。实战跟随怪物命中时刻，数字保持原位。慢放为六分之一速。',
        turnBanner: '敌方题签伴随弃牌，玩家题签随操作解锁出现。这里以第 2 回合为例，实战间隔随敌人动作变化。',
        victory: '战斗牌和物资卡共用选牌界面，点击卡牌直接领取。战斗牌示例跟随当前职业。',
        defeat: '按当前容量用轻物资模拟满载。游戏内点牌堆可逐张查看，返回保留滚动位置。',
        breakthrough: `双斩间隔 ${Math.round(base().motion.breakthrough.gap*1000)} 毫秒。三段起每刀等速快切，间隔最多 ${Math.round(base().motion.breakthrough.seriesGap*1000)} 毫秒。末刀加宽，保留短暂交叉。`,
        healing: '数字立即显示实际生命。新增区段以珊瑚红回填，亮边随轻微脉动收束。示意读取当前草稿的生命上限和回复牌。',
    }[mode];
    return `<div class="section-head"><h2>${categories[mode]}</h2>${['cards', 'flight', 'resolve', 'victory'].includes(mode) ? professionTabs() : '<small>节奏示意</small>'}</div>
        <div class="motion-bed">${fan()}</div>
        <footer class="motion-footer"><div>${note(message)}</div>
        <div class="inline">${actions.map(([k, label]) => btn(label, 'auth-motion', 'play', k)).join('')}</div></footer>`;
}
export function motionPage() {
    return `<div class="collection-page">
        <div class="collection-tools motion-tools">${heading('motion', '动效与交互', '', tabs('motionTab', Object.entries(categories), 'segmented'))}</div>
        <section class="scroll-page" data-scroll="motion-${ui.motionTab}"><div class="page-limit effects-layout">
        <div class="sheet motion-preview" id="motion-preview">${motionPreview()}</div>
        <div class="sheet stack"><div class="section-head"><h2>调节参数</h2>${btn('还原本组', 'auth-reset-value', 'undo', 'motion.' + ui.motionTab)}</div>
        ${motionParams()}${note('示意使用当前草稿参数。原生输入、骨骼与完整动效可通过顶部「运行游戏」检查。')}</div></div></section></div>`;
}
export function playMotion(which) {
    stopMotion();
    const preview = $('#motion-preview');
    preview.innerHTML = motionPreview();
    const mode = ui.motionTab,
        start = performance.now();
    if (mode === 'title') {
        if (which === 'ambient') previewDesk(true);
        return;
    }
    if (mode === 'cards' && which === 'notes') {
        $('.motion-bed', preview).innerHTML = cardNotes();
        return;
    }
    const { cards, flight: f, resolve: r, feedback: g, camera: c } = base().motion;
    const nodes = all('.fan-card', preview);
    const drag = new CardDragMotion(cards);
    let last = 0;
    const clamp = (t) => Math.min(1, Math.max(0, t));
    const progress = (t, d) => clamp(t / Math.max(0.001, d));
    function tick(now) {
        if (!preview.isConnected) return;
        const t = (now - start) / 1000;
        let end = 0;
        if (mode === 'dye') {
            end = dyePreviewFrame(preview, base(), which, t);
        } else if (mode === 'vitals') {
            end = vitalPreviewFrame(preview, base(), which === 'rush' ? 6 : 2, t);
        } else if (mode === 'numbers') {
            end = numberPreviewFrame(preview, base(), which, t);
        } else if (mode === 'status') {
            end = statusPreviewFrame(preview, base(), which, t);
        } else if (mode === 'strike') {
            end = strikePreviewFrame(preview, base(), which, t);
        } else if (mode === 'breakthrough') {
            end = strikePreviewFrame(preview, base(), which, t, true);
        } else if (mode === 'guard') {
            end = guardPreviewFrame(preview, base(), which, t);
        } else if (mode === 'intent') {
            end = intentPreviewFrame(preview, base(), which, t);
        } else if (mode === 'turnBanner') {
            end = bannerPreviewFrame(preview, base(), which, t);
        } else if (mode === 'victory') {
            end = victoryPreviewFrame(preview, base(), which, t);
        } else if (mode === 'defeat') {
            end = defeatPreviewFrame(preview, base(), which, t);
        } else if (mode === 'healing') {
            end = healingPreviewFrame(preview, base(), which, t);
        } else if (mode === 'cards') {
            // B2 is the non-targeted starter. B1 stays in its slot when aiming.
            const el = nodes[1],
                s = el.style;
            const release = 2.2;
            end = release + cards.dragReturnTime;
            if (t >= end) {
                preview.innerHTML = motionPreview();
                return;
            }
            const ease = (p) => (1 - Math.cos(Math.PI * p)) / 2;
            const dx = 355 * progress(t - 0.25, 0.3) - 460 * progress(t - 1.15, 0.35);
            const dy = 180 * ease(progress(t, 0.4));
            drag.step(dx, dy, Math.min(t, release) - last);
            last = t;
            const mix =
                ease(progress(t, cards.hoverTime)) *
                (1 - progress(t - release, cards.dragReturnTime)) ** 3;
            const restY = Number(s.getPropertyValue('--y'));
            const restScale = Number(s.getPropertyValue('--scale'));
            const restAngle = parseFloat(s.getPropertyValue('--angle'));
            s.zIndex = '2';
            s.pointerEvents = 'none';
            s.left =
                50 + (Number(s.getPropertyValue('--x')) + mix * (dx + drag.offsetX)) / 10 + '%';
            s.top =
                'calc(100% - ' + (restY + mix * (cards.dragLift + dy + drag.offsetY)) / 10 + 'cqw)';
            s.transform =
                'translate(-50%,-50%) rotate(' +
                (restAngle - mix * (restAngle + drag.angle)) +
                'deg) scale(' +
                (restScale + mix * (Math.max(1, restScale) - restScale)) +
                ')';
        } else if (mode === 'flight') {
            const draw = which === 'draw',
                duration = draw ? f.drawTime : f.discardTime,
                gap = draw ? f.drawSpacing : f.discardSpacing;
            end = duration + gap * 3;
            nodes.forEach((el, i) => {
                const s = el.style,
                    p = progress(t - i * gap, duration);
                const slot = {
                    x: Number(s.getPropertyValue('--x')),
                    y: Number(s.getPropertyValue('--y')),
                };
                const a = draw ? { x: -438, y: -114 } : slot,
                    b = draw ? slot : { x: 438, y: -114 };
                const dx = b.x - a.x,
                    bend = draw ? f.drawArc : f.discardArc;
                const v = quadraticBezierPoint(
                    a,
                    {
                        x: a.x + dx * bend,
                        y:
                            Math.max(a.y, b.y) +
                            (draw
                                ? f.drawLift + Math.min(54, Math.abs(dx) * 0.065)
                                : f.discardLift),
                    },
                    b,
                    easeFlightProgress(which, p)
                );
                const alpha = draw
                    ? progress(p - f.drawReveal, 1 - f.drawReveal)
                    : 1 - progress(p, f.discardHide);
                el.style.left = 50 + v.x / 10 + '%';
                el.style.top = 50 - v.y / 5.8 + '%';
                el.style.transform =
                    'translate(-50%,-50%) scale(' +
                    (0.04 + alpha * 0.96) +
                    ') rotate(' +
                    -f.turnAngle * (1 - alpha) +
                    'deg)';
                el.style.opacity = Math.min(1, alpha * 5);
            });
        } else if (mode === 'resolve') {
            const out = r[which];
            end = r.enter + r.hold + out;
            const x = progress(t - r.enter - r.hold, out),
                y = progress(t, r.enter);
            nodes[0].style.opacity = String(Math.min(1, y * 4, 1 - x));
            nodes[0].style.transform =
                'translate(-50%,-50%) translate(' +
                (which === 'discard' ? x * 160 : 0) +
                '%,' +
                (90 * (1 - y) + x * 40) +
                '%) scale(' +
                r.scale * (0.6 + 0.4 * y) * (1 - 0.86 * x) +
                ')';
        } else if (mode === 'feedback') {
            const a = g.defeatFadeIn,
                b = a + g.captionIn + g.hold;
            end = b + g.captionOut + g.defeatFadeOut;
            $('#preview-caption').style.opacity = Math.min(
                progress(t - a, g.captionIn),
                1 - progress(t - b, g.captionOut)
            );
            $('#preview-curtain').style.opacity = Math.min(
                progress(t, a),
                1 - progress(t - b - g.captionOut, g.defeatFadeOut)
            );
        } else if (mode === 'camera') {
            end = (2 * (c.zoomMax - c.zoom)) / c.zoomSpeed;
            $('#zoom-mini').style.transform =
                'scale(' + (c.zoom + Math.min(t, Math.max(0, end - t)) * c.zoomSpeed) + ')';
        }
        if (t < end && t < 30) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
}
export function refreshVisual() {
    if (ui.page === 'artwork') refreshResources();
    if (ui.page === 'motion') {
        const notes = ui.motionTab === 'cards' && !!$('#motion-preview .card-note-stack');
        stopMotion();
        $('#motion-preview').innerHTML = motionPreview();
        if (ui.motionTab === 'title') previewDesk();
        if (notes) $('#motion-preview .motion-bed').innerHTML = cardNotes();
    }
    if (ui.page === 'artwork' && $('#art-aliases')) $('#art-aliases').innerHTML = cardBindings();
}

const layerLabels = {
    CardPresentation: '战斗卡面',
    CardDye: '手牌染色',
    BattleControls: '战斗控件与生命条',
    TurnBanner: '回合交替',
    Victory: '卡牌奖励',
    Defeat: '战败结算',
    EndTurn: '结束回合按钮',
    CardHoverTooltip: '悬停说明',
    SupplyCardFace: '物资卡面',
    InventoryRowPresentation: '行囊条目',
    SupplyBagLayout: '背包格子',
    SupplyBagPanel: '拖拽提示',
    CampAtmosphere: '营地气氛',
    SceneAtmosphere: '场景尘埃',
    MapPointPresentation: '地点状态',
    ParchmentOnionMap: '迷宫地图',
    RouteMap: '路线地图',
    RoutePoint: '路线节点',
    TrailEngraving: '路线刻印',
    ContactShadow: '接触阴影',
    DeckStackGraphic: '牌堆',
    FieldPanel: '底板',
    PaperPanel: '纸页',
    SceneShade: '遮罩',
    ShapeGraphic: '图形',
    CampSkillTree: '技能树',
    CampTaskJournal: '日志',
    CampWarehouse: '仓库',
    LabyrinthInterface: '界面描边',
    PlayerControls: '控件提示',
    RecipeCardView: '配方材料',
    StatusBar: '状态栏',
    TideBattleLayout: '战斗站位',
    UIProgress: '进度条',
    UIValue: '状态数值',
    drawBeam: '抽牌光束',
    discardBeam: '弃牌光束',
    reshuffleBeam: '洗牌光束',
    arrow: '指向箭头',
    lock: '锁定箭头',
};
const styleNames = {
    pages: '分页',
    layout: '卡面排版',
    curtains: '帘布',
    colors: '基础色',
    paintedControls: '贴图按钮',
    button: '按钮',
    card: '卡面',
    panel: '弹层',
    hud: '状态栏',
    layers: '组件色板',
    rules: '规则区',
    variants: '按钮样式',
    primary: '主按钮',
    secondary: '次按钮',
    quiet: '轻按钮',
    danger: '危险',
    common: '普通',
    rare: '稀有',
    scarce: '罕见',
    red: '红色物资文字',
    redFabric: '红色物资帘布',
    unitColor: '物资点单位',
    diamondColor: '物资题材分隔菱形',
    halo: '外晕',
    head: '光头',
    mid: '光带',
    core: '内核',
    mote: '微粒',
    ripple: '涟漪',
    shadow: '投影',
    trim: '牌堆边框',
    turnFace: '常态底色',
    turnInk: '常态文字',
    turnShadow: '常态投影',
    turnLitFace: '悬停与焦点底色',
    turnLitInk: '悬停与焦点文字',
    turnLitShadow: '悬停与焦点投影',
    turnGleam: '金属高光',
    turnFocus: '焦点描边',
    turnFocusOutline: '焦点暗边',
    turnPressedFace: '按下底色',
    turnPressedInk: '按下文字',
    turnPressedShadow: '按下投影',
    turnDisabledFace: '禁用底色',
    turnDisabledInk: '禁用文字',
    emptyPile: '空牌堆插画',
    spine: '脊线',
    body: '主体',
    reticle: '准星',
    title: '卡名',
    keyword: '关键词',
    description: '说明文字',
    supplyDescription: '物资描述',
    rage: '蓄势',
    normalText: '常规文字',
    blockedText: '不可用文字',
    normal: '默认',
    disabled: '禁用',
    pressed: '按下',
    hover: '悬停',
    focus: '聚焦',
    line: '描边',
    fill: '填充',
    activeLine: '选中描边',
    text: '文字',
    canvas: '背景',
    ink: '墨色',
    muted: '次要',
    paper: '纸面',
    paperShade: '暗部',
    paperSelected: '选中底面',
    lineSoft: '细线',
    ochre: '赭黄',
    olive: '橄榄色',
    brown: '棕色',
    warning: '警告',
    typeText: '类型文字',
    stock: '底材',
    stockText: '底材文字',
    accent: '强调色',
    backdrop: '遮罩',
    health: '生命',
    save: '存档',
    healthBar: '生命条',
    emptyBar: '空槽',
    darkFocusLine: '深色焦点线',
    darkDisabledFill: '深色禁用底',
    darkDisabledLine: '深色禁用线',
    darkDisabledText: '深色禁用文字',
    darkQuietHover: '深色悬停',
    darkQuietPressed: '深色按下',
    darkQuietText: '深色文字',
    disabledFill: '禁用底色',
    disabledLine: '禁用线',
    disabledText: '禁用文字',
    focusLine: '焦点描边',
};
const tokens = {
    createBox: '说明',
    drawQuietBox: '说明框',
    layoutBoxes: '词条',
    layoutPaintedFace: '卡面',
    layoutCostSeal: '费用徽章',
    updateConditionGem: '条件宝石',
    costSealBlocked: '体力圆槽不可用',
    showModelArtwork: '插画',
    showKeywords: '关键词',
    applyAppearance: '状态',
    makeLabel: '文字',
    refreshFill: '区域',
    drawScrollSurface: '卷轴',
    drawDashedTrail: '路线',
    drawHandBrushedRing: '手绘圈',
    drawBoard: '地图底板',
    drawGateDangerPill: '风险牌',
    placeRiftBeacon: '裂隙',
    placeFramelessNode: '节点',
    drawZoomControls: '缩放控件',
    drawLegend: '图例',
    drawExitBar: '出口',
    layoutSupplyBag: '物资格',
    moveHighlight: '换位',
    drawDust: '尘埃',
    show: '显示',
    refresh: '状态',
    draw: '绘制',
    paint: '底色',
    line: '线',
    mark: '标记',
};
function toneLabel(key) {
    if (styleNames[key]) return styleNames[key];
    const head = Object.keys(tokens).find((k) => key.startsWith(k));
    const match = key.match(/(\d+)$/)?.[0] ?? '';
    const tail = [
        ['OutlineColor', '描边'],
        ['ShadowColor', '投影'],
        ['StrokeColor', '轮廓'],
        ['FillColor', '填充'],
        ['InnerLine', '内线'],
        ['ZoomReadoutLabel', '倍率文字'],
        ['CostLabelColor', '费用数字'],
        ['RimTint', '外沿'],
        ['SideTabSpriteColor', '帘布'],
        ['SpriteColor', '贴图'],
        ['StatusColor', '状态文字'],
        ['BodyColor', '正文'],
        ['TitleColor', '标题'],
        ['MetaColor', '副标题'],
        ['Title', '标题'],
        ['Body', '正文'],
        ['Status', '状态'],
        ['Meta', '副标题'],
        ['Text', '文字'],
        ['Fill', '填充'],
        ['Line', '线条'],
        ['Border', '边框'],
        ['Warning', '警示'],
        ['Summary', '摘要'],
        ['Lbl', '文字'],
        ['Tint', '着色'],
        ['Color', '颜色'],
    ].find(([end]) => key.replace(/\d+$/, '').endsWith(end));
    return [head ? tokens[head] : key.replace(/\d+$/, ''), tail?.[1] ?? '', match]
        .filter(Boolean)
        .join(' · ');
}
function swatch(path, value) {
    const key = path.split('.').at(-1);
    const label = path.startsWith('theme.layers.CardHoverTooltip.') ? {
        title:'标题',body:'正文',meta:'分类',status:'生效信息',muted:'未满足条件',paper:'纸底',edge:'细边',
        corner:'受光切角',hairline:'标题细线',shade:'纸面暗部',shadow:'纸张投影',
    }[key] : path.startsWith('theme.layers.CardDye.') ? inkLabel(key)
        : path.startsWith('theme.layers.TurnBanner.') ? {
        playerInk: '玩家文字', playerLine: '玩家细线', playerCore: '玩家亮边',
        enemyInk: '敌方文字', enemyLine: '敌方细线', enemyCore: '敌方亮边',
        number: '回合数', outline: '文字描边', shadow: '文字投影',
    }[key] : path.startsWith('theme.layers.Defeat.') ? {
        title:'标题',kept:'带回数量',lost:'遗失数量',line:'分隔线',ink:'正文',veil:'战场压暗',
    }[key] : path.startsWith('theme.layers.Victory.') ? {
        divider: '领取栏细线', detail: '奖励说明', detailFocus: '悬停说明', rowTint: '悬停底色',
        veil: '背景压暗', title: '标题', line: '细线', ink: '正文', muted: '次要文字',
        rim: '返回奖励描边', disabled: '返回奖励底色',
    }[key] : toneLabel(key);
    const alpha = value.length === 9;
    return `<div class="swatch-row" data-swatch="${path}" title="${esc(path)}">
        <input type="color" aria-label="${esc(label)}颜色" data-bind="@rgb.${path}" data-field="${path}" value="${value.slice(0, 7)}">
        <div><b>${esc(label)}</b><code>${value}</code></div>
        ${alpha ? `<input type="range" min="0" max="255" step="1" data-bind="@alpha.${path}" aria-label="${esc(label)}不透明度" value="${parseInt(value.slice(-2), 16)}">` : ''}
        ${action('undo', '恢复单色', 'auth-reset-value', path)}
    </div>`;
}
function themePart(path, group) {
    const nums = [],
        paints = [],
        nested = [];
    for (const [k, v] of Object.entries(group)) {
        const key = path + '.' + k;
        if (!currentPath(key)) continue;
        if (typeof v === 'number') nums.push(parameter(key));
        else if (typeof v === 'string') paints.push(swatch(key, v));
        else nested.push(sect(styleNames[k] ?? k, themePart(key, v)));
    }
    return (
        (paints.length ? '<div class="swatches">' + paints.join('') + '</div>' : '') +
        (nums.length ? grid(...nums) : '') +
        nested.join('')
    );
}
function demoTheme() {
    const t = base().theme;
    if (ui.themeTab === 'layers' && ui.tintGroup === 'CardHoverTooltip') return cardNotes();
    if (ui.themeTab === 'layers' && ui.tintGroup === 'TurnBanner') return bannerStage(base());
    if (ui.themeTab === 'layers' && ui.tintGroup === 'Defeat') return defeatStage(base());
    if (ui.themeTab === 'layers' && ui.tintGroup === 'Victory')
        return victoryStage(base(), 'list', 'loot-theme') + victoryStage(base(), 'supply');
    if (ui.themeTab === 'pages') return pageExamples(t.pages);
    if (ui.themeTab === 'curtains') {
        return `<div class="curtain-review">${Object.entries(types)
            .map(
                ([type, label]) =>
                    `<section><h3>${label}</h3><div class="curtain-samples">${Object.entries(gradesFor(type))
                        .map(
                            ([rarity, name]) =>
                                `<div><span class="curtain-tile">${templateSample(type) ? face(templateSample(type), { type, rarity, blank: true }) : note('暂无卡牌')}</span><small>${name}</small></div>`
                        )
                        .join('')}</div></section>`
            )
            .join('')}</div>`;
    }
    const allCards =
        ui.themeTab === 'layout' && ui.profession === 'warrior'
            ? professionCards()
            : [...professionCards(), ...careerStock()];
    const card =
        allCards.find((c) => (c.code ?? c.id) === ui.toneCard) ??
        templateSample('attack') ??
        allCards[0];
    if (!card) return note('当前职业没有可预览的卡牌。');
    if (ui.themeTab === 'layout' || ui.themeTab === 'card') {
        const editing = ui.themeTab === 'layout';
        const hand = !editing && ui.profession === 'magician' && card.role !== 'supply';
        return (
            '<div class="tone-card" ' +
            (editing ? 'id="layout-card"' : '') +
            '><div>' +
            face(card, { condition: 'ready', hand }) +
            '</div><output></output></div>' +
            select(
                '预览卡牌',
                '@tone-card',
                allCards.map((c) => [c.code ?? c.id, c.name]),
                { value: card.code ?? card.id }
            ) +
            note(
                editing
                    ? '拖动插画、徽章、帘布或文字。坐标从左上角起算，向右、向下为正。输入数值可精调。'
                    : hand
                      ? '按战斗手牌的 174 × 258 尺寸预览。从四行字号起，每少一行放大一档。长句按牌宽收小，首行、后文和「消耗」保持同字号。'
                      : '手牌使用 224 × 340 设计尺寸。小卡字号用于紧凑状态，展开尺寸只影响阅读。'
            ) +
            link('查看所有模板', 'templates')
        );
    }
    const tones = Object.entries(t.button.variants)
        .map(
            ([key, c]) =>
                `<div style="background:${c.fill};color:${c.text};border:1px solid ${c.line}">${styleNames[key]}</div>`
        )
        .join('');
    return `<div class="tone-card"><div>${face(card)}</div></div>
        <div class="tone-buttons">${tones}</div>
        <div class="tone-strip">${Object.values(t.colors)
            .map((color) => `<i style="background:${color}"></i>`)
            .join('')}</div>
        ${note('示例展示战斗卡面文字、基础色与按钮常态。部分尺寸由预制体固定，组件色和不同交互状态请在游戏中核对。')}`;
}
export function themePage() {
    const kind = ui.themeTab;
    const fields = [
        'card',
        'layout',
        'curtains',
        'button',
        'colors',
        'paintedControls',
        'panel',
        'hud',
        'pages',
        'layers',
    ];
    const isLayer = kind === 'layers';
    const path = isLayer
        ? 'theme.layers.' + ui.tintGroup
        : 'theme.' + (kind === 'layout' ? selectedLayout() : kind);
    return `<div class="collection-page">
        <div class="collection-tools">${heading(
            'palette',
            '界面主题',
            '',
            tabs(
                'themeTab',
                fields.map((k) => [k, styleNames[k]]),
                'segmented'
            )
        )}</div>
        <section class="scroll-page" data-scroll="tokens-${path}"><div class="page-limit theme-layout">
            <div class="theme-sample sheet">${professionTabs()}<div id="demo-tone">${demoTheme()}</div></div>
            <div class="sheet stack">
                <div class="section-head"><h2>${isLayer ? '组件颜色' : styleNames[kind]}</h2>${btn('还原本组', 'auth-reset-value', 'undo', path)}</div>
                ${
                    isLayer
                        ? select(
                              '组件',
                              '@tint-group',
                              Object.keys(base().theme.layers)
                                  .filter((id) => currentPath('theme.layers.' + id))
                                  .map((id) => [id, layerLabels[id] ?? id]),
                              { value: ui.tintGroup }
                          )
                        : ''
                }
                ${kind === 'pages' ? note('这里只改变页面上一次显示的数量。战后与搜刮的掉落候选数量在牌组与奖励中调整。') + link('调整仓库分页', 'camp', 'camp.shelfSize') : ''}
                ${kind === 'button' ? note('仅调整标准按钮。标牌、图标和有独立布局的按钮保留原生尺寸。') : ''}
                ${kind === 'layout' ? layoutControls() : kind === 'curtains' ? curtainControls() : themePart(path, at(path))}
            </div>
        </div></section>
    </div>`;
}
function curtainControls() {
    return (
        note('独立投影与帘布分别叠放。攻击和防御原画带有固有布边阴影，默认独立投影浓度为零。') +
        Object.entries(types)
            .map(([type, label]) =>
                sect(
                    label,
                    select('帘形', 'artwork.curtainShapes.' + type, Object.entries(shapes)) +
                        grid(
                            ...['brightness', 'shadowOpacity', 'shadowX', 'shadowY'].map((key) =>
                                parameter('theme.curtains.' + type + '.' + key)
                            )
                        )
                )
            )
            .join('') +
        btn('还原帘形绑定', 'auth-reset-value', 'undo', 'artwork.curtainShapes')
    );
}
export function refreshTheme(el) {
    if (el?.closest('[data-swatch]')) {
        const row = el.closest('[data-swatch]');
        $('code', row).textContent = at(row.dataset.swatch);
    }
    $('#demo-tone').innerHTML = demoTheme();
}
export function visualEdit(path, value) {
    if (resourceEdit(path, value)) return true;
    if (path.startsWith('@rgb.')) {
        const key = path.slice(5);
        put(key, value + at(key).slice(7));
    } else if (path.startsWith('@alpha.')) {
        const key = path.slice(7);
        put(key, at(key).slice(0, 7) + Number(value).toString(16).padStart(2, '0'));
    } else if (path === '@tint-group') ui.tintGroup = value;
    else if (path === '@control-key') ui.controlKey = value;
    else if (path === '@tone-card') ui.toneCard = value;
    else return false;
    return true;
}

function layoutControls() {
    const prefix = 'theme.' + selectedLayout() + '.';
    const fields = (...keys) =>
        grid(
            ...keys
                .filter((k) => ui.authoring.parameters[prefix + k])
                .map((k) => parameter(prefix + k))
        );
    return (
        note(
            ui.profession === 'warrior'
                ? '排版只应用于战士卡。'
                : '魔术师排版沿用原有坐标。物资卡共用这里的重量徽章和位置。'
        ) +
        sect(
            '挂点与帘布',
            fields(
                'badgeX',
                'badgeY',
                'costSealWidth',
                'costSealOffsetY',
                'weightWidth',
                'curtainWidth',
                'curtainHeight',
                'curtainDrop'
            )
        ) +
        sect(
            '插画与分隔纹',
            fields('artHeight', 'artOffset', 'dividerY', 'dividerWidth', 'gemSize')
        ) +
        sect('标题与规则区', fields('titleY', 'typeY', 'effectOffset', 'detailOffset'))
    );
}

export function searchColors() {
    const rows = [];
    function visit(obj, path, scope) {
        for (const [key, v] of Object.entries(obj)) {
            const id = path + '.' + key;
            if (!currentPath(id)) continue;
            if (typeof v === 'object') visit(v, id, layerLabels[key] ?? styleNames[key] ?? scope);
            else if (typeof v === 'string' && v.startsWith('#'))
                rows.push({
                    title: scope + ' · ' + toneLabel(key),
                    key: id,
                    group: '配色',
                    page: 'theme',
                    symbol: 'palette',
                    tags: v,
                });
        }
    }
    visit(base().theme, 'theme', '界面');
    return rows;
}

const controlNames = {
    settings: '设置',
    help: '帮助',
    'rules-help': '旧规则帮助',
    restart: '重开',
    map: '地图',
    bag: '牌组',
    'supply-bag': '物资背包',
    'recipe-open': '地图配方',
    'entry-confirm': '出发确认',
    'modal-cancel': '弹窗取消',
    'modal-close': '弹窗关闭',
    'modal-confirm': '弹窗确认',
    'map-enter': '进入地点',
    'shelter-done': '返营完成',
    'resolve-choice-confirm': '选牌确认',
    'bag-prev': '行囊上一页',
    'bag-next': '行囊下一页',
    'bag-reader-close': '合上说明',
    'bag-details': '完整说明',
    'bag-filter-all': '全部卡牌',
    'bag-filter-deck': '出战卡牌',
    'bag-filter-found': '途中所得',
    'bag-filter-overflow': '安全箱筛选',
    'bag-filter-supplies': '物资筛选',
    'bag-mode': '行囊模式',
    'audio-on': '声音开启',
    'audio-off': '静音',
    'shelter-repair': '修复',
    'choice-back': '取消选牌',
    'choice-skip': '跳过',
    'choice-prev': '选牌上一页',
    'choice-next': '选牌下一页',
    'claim-supplies': '领取物资',
    'reward-bag': '奖励背包',
    'claim-card': '领取卡牌',
    'toggle-remove': '移出牌组',
    'toggle-add': '加入牌组',
    'discard-item': '丢弃物品',
    'tier-cost': '入场费用',
    'tier-energy': '出发体力',
    saved: '进度已保存',
    unsaved: '运行不保存',
    warning: '存档异常',
    'recipe-ready': '配方可合成',
    'recipe-partial': '材料不足',
    'recipe-missing': '材料缺失',
    'recipe-crafted': '合成完成',
    'painted-recipe': '状态栏配方',
    'painted-close': '配方页关闭',
};
const iconCaptions = {
    gate: '门锁',
    save: '存储',
    saved: '已保存',
    unsaved: '未保存',
    warning: '警告',
    day: '天数',
    supplies: '物资',
    health: '生命',
    cards: '牌组',
    map: '地图',
    journal: '日志',
    settings: '设置',
    sound: '声音',
    muted: '静音',
    help: '帮助',
    restart: '重开',
    close: '关闭',
    back: '后退',
    next: '下一页',
    prev: '上一页',
    go: '前往',
    turn: '回合',
    check: '确认',
    claim: '领取',
    skip: '跳过',
    heal: '回复',
    keeper: '守门人',
    warehouse: '仓库',
    fire: '火焰',
    camp: '营地',
    draw: '抽牌',
    discard: '弃牌',
    detail: '详情',
    filter: '筛选',
    sort: '排序',
    bag: '背包',
    drop: '丢弃',
    add: '加入',
    remove: '移出',
    craft: '合成',
    attack: '攻击',
    block: '格挡',
    energy: '体力',
    clock: '时间',
    gift: '奖励',
    book: '书册',
    info: '提示',
    home: '返回',
    undo: '撤销',
    lock: '锁定',
    branch: '分支',
    flag: '旗帜',
    coins: '旧币',
    bookmark: '书签',
    inventory: '行囊',
    open: '打开',
    native: '原生贴图',
};
const currentControls = () =>
    Object.keys(art().controls).filter((k) => currentPath('artwork.controls.' + k));
export function searchIcons() {
    return currentControls().map((id) => ({
        title: controlNames[id] ?? id,
        key: 'artwork.controls.' + id,
        group: '图标',
        symbol: 'image',
        page: 'artwork',
        tags: iconCaptions[art().controls[id]],
    }));
}
function controlGallery() {
    const id = ui.controlKey,
        choices = Object.keys(ui.authoring.atlas.controls.frames);
    if (ui.authoring.nativeIcons.includes(id)) choices.unshift('native');
    const key = 'artwork.controls.' + id,
        labels = currentControls().map((id) => [id, controlNames[id] ?? id]);
    return `<div class="bindings-panel">
    <section class="sheet stack">
        ${select('选择用途', '@control-key', labels, { value: id })}
        <div class="symbol-pair">
        ${[
            [at(key, work.base), '已保存'],
            [at(key), '当前草稿'],
        ]
            .map(
                ([value, label]) =>
                    `<div><span>${label}</span>${sprite('controls', value)}<b>${esc(iconCaptions[value] ?? value)}</b></div>`
            )
            .join('')}
        </div>
        ${select(
            '使用图标',
            key,
            choices.map((k) => [k, iconCaptions[k] ?? k])
        )}
        ${btn('恢复本项', 'auth-reset-value', 'undo', key)}
        ${note('图标跟随控件用途，操作和快捷键保持原样。带原画的按钮可以随时切回原生贴图。')}
    </section>
    <section class="sheet">
        <div class="section-head"><h2>选择图标</h2>${btn('还原整组', 'auth-reset-value', 'undo', 'artwork.controls')}</div>
        <div class="icon-shelf">${choices.map((k) => `<button data-action="auth-set-icon" title="${esc(k)}" data-key="${esc(k)}" aria-pressed="${art().controls[id] === k}">${sprite('controls', k)}${esc(iconCaptions[k] ?? k)}</button>`).join('')}</div>
    </section></div>`;
}
function relicBindings() {
    const labels = {
        ...Object.fromEntries(
            Object.entries({ ...base().camp.relics, ...base().extraction.relicChest.items }).map(([id, row]) => [id, row.name])
        ),
        emptyShelf: '仓库无遗物时',
    };
    const choices = Object.keys(ui.authoring.atlas.relics.frames).map((id) => [
        id,
        labels[id] ?? id,
    ]);
    return `<div class="section-head"><h2>遗物插画</h2>${link('宝箱投放与效果', 'extraction', 'extraction.relicChest.title')}${link('商店遗物', 'camp', 'relics')}</div><div class="relic-bindings">${Object.entries(
        art().relicFrames
    )
        .map(([id, value]) =>
            sheet(
                sprite('relics', value) + select(labels[id], 'artwork.relicFrames.' + id, choices)
            )
        )
        .join('')}</div>`;
}

function pageExamples(pages) {
    const count = (n) => Math.max(1, Math.min(6, Number(n) || 1));
    const demo = professionCards()
        .filter((c) => c.type === 'attack' || c.effect?.type === 'damage')
        .slice(0, count(pages.choices));
    const examples = [
        ['抽牌堆', base().limits.combat.handLimit, pages.pile],
        [
            '战斗选牌',
            base()['suit-enemies'].enemies[ui.suitMonster]?.rewardChoices ?? 3,
            pages.choices,
        ],
        ['遗物商店', Object.keys(base().camp.relics).length, pages.shop],
    ];
    return `<div class="page-demo">
        <div class="section-head"><h2>战斗选牌</h2><small>平铺示意</small></div>
        <div class="mini-choice">${demo.map((c) => '<div>' + face(c) + '</div>').join('')}</div>
        ${examples.map(([title, total, step]) => `<div class="meter-line"><b>${title}</b><span>${total} 项</span><span>${title==='抽牌堆'? '每行最多 '+step+' 张' :title==='战斗选牌' ? (total>step?'滚动':'平铺') : Math.max(1,Math.ceil(total/count(step)))+' 页'}</span></div>`).join('')}
        ${note('牌组和牌堆可连续滚动。战斗选牌超过平铺上限时切换为滚动列表。')}
    </div>`;
}
