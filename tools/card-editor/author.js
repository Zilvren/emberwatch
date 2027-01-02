import { chooseAsset, resourceSearch } from './resources.js';
import { styleFace } from './card-layout.js';
import { work, ui, put, at, copy, mutate, currentPath } from './workshop.js';
import { $, esc, modal, notice } from './forms.js';
import { distributionAction } from './distribution.js';
import { wordingPage, refreshText, chooseText, wordAction, searchWording } from './wording.js';
import { soundPage, listenTo, stopSound, soundInput } from './sounds.js';
import {
    motionPage,
    themePage,
    artworkPage,
    searchColors,
    searchIcons,
    refreshVisual,
    refreshTheme,
    visualEdit,
    playMotion,
    previewDesk,
    stopMotion,
} from './visuals.js';

export const authorPages = {
    texts: ['文案', 'ink', wordingPage],
    artwork: ['资源', 'image', artworkPage],
    sound: ['声音', 'sound', soundPage],
    motion: ['动效', 'motion', motionPage],
    theme: ['主题', 'palette', themePage],
};
export function extraSearch() {
    return [
        ...Object.entries(work.data.extraction.relicChest.items).map(([id,item]) => ({
            page: 'extraction', key: 'extraction.relicChest.items.' + id + '.name',
            group: '遗物宝箱', title: item.name, tags: id + ' ' + item.effect, symbol: 'map'
        })),
        ...Object.entries(ui.authoring.parameters)
            .filter(([k]) => currentPath(k))
            .map(([path, field]) => {
                const page = path.split('.')[0];
                return {
                    title: field.label,
                    key: path,
                    page,
                    symbol: authorPages[page]?.[1] ?? 'sliders',
                    group: '参数',
                };
            }),
        ...work.data.camp.dialogue.map((r) => ({
            page: 'camp',
            key: 'dialogue',
            group: '守门人',
            title: r.next,
            tags: r.line,
            symbol: 'chapter',
        })),
        ...resourceSearch(),
        ...searchColors(),
        ...searchIcons(),
        ...searchWording(),
    ];
}
export function authorTarget(page, key) {
    if (!key) return;
    if (page === 'artwork' && key === 'chest-art') {
        ui.artworkTab = 'map';
        ui.jumpField = 'terrace.relicSheet.resource';
        return;
    }
    if (page === 'texts') chooseText(key);
    if (page === 'artwork' && key.startsWith('painting/')) {
        ui.artworkTab = 'paintings';
        ui.assetCard = key.slice(9);
        ui.assetSearch = '';
        return;
    }
    if (page === 'artwork' && key.startsWith('field/')) {
        ui.artworkTab = 'rooms';
        ui.fieldArt = key.slice(6);
        return;
    }
    if (page === 'artwork' && key.startsWith('art/')) {
        ui.artworkTab = key.slice(4);
        return;
    }
    if (page === 'extraction' && key.startsWith('region/')) {
        ui.mapFocus = key.slice(7);
        ui.mapStage = ui.mapFocus === 'depths' ? 2 : 1;
        ui.mapMode = ui.mapStage === 1 ? 'regions' : 'all';
        return;
    }
    const [table, section] = key.split('.');
    if (table !== page || !section) return;
    if (page === 'artwork') {
        ui.artworkTab =
            {
                controls: 'controls',
                relicFrames: 'relics',
                skillFrames: 'skills',
                inventoryOrder: 'skills',
                aliases: 'cards',
                mapIcons: 'map',
            }[section] ?? 'rooms';
        const id = key.split('.')[2];
        if (section === 'controls' && Object.hasOwn(work.data.artwork.controls, id))
            ui.controlKey = id;
    }
    if (page === 'limits') ui.limitsTab = section === 'fist' ? 'combos' : 'basic';
    if (page === 'motion') ui.motionTab = section;
    if (page === 'theme') {
        ui.themeTab = section === 'warriorLayout' ? 'layout' : section;
        if (section === 'warriorLayout') ui.profession = 'warrior';
        const group = key.split('.')[2];
        if (section === 'layers' && Object.hasOwn(work.data.theme.layers, group))
            ui.tintGroup = group;
    }
    if (page === 'sound')
        ui.soundTab =
            section === 'tones'
                ? 'tones'
                : section === 'arrivals'
                  ? 'entry'
                  : /^sound[.]mix[.](runLength|pitchJitter|runFade)$/.test(key) ||
                      (['fallback', 'discard', 'draw'].includes(section) &&
                          !key.endsWith('.volume'))
                    ? 'cards'
                    : 'mix';
    if (page === 'rewards') ui.pool = 'rules';
    if (page === 'camp')
        ui.campTab = ['skills', 'relics', 'tasks', 'dialogue'].includes(section)
            ? section
            : 'departure';
    if (
        page === 'chapter' &&
        [
            'initialDay',
            'initialHealth',
            'initialSupplies',
            'maxHealth',
            'undergroundTitle',
        ].includes(section)
    )
        ui.chapterTab = 'initial';
    if (page === 'extraction' && ['config','rooms','relicChest'].includes(section)) ui.mapTab = section;
    if (page === 'extraction' && section === 'battleRooms') ui.mapTab = 'battles';
    if (page === 'extraction' && ['legacy', 'placement'].includes(section)) {
        ui.mapTab = 'placement';
        ui.placementTab =
            section === 'legacy'
                ? 'legacy'
                : /(innerShare|rotationDegrees|branchChance|mirrorChance|rift|Spacing)/.test(key)
                  ? 'shape'
                  : 'density';
    }
    ui.jumpField = key;
}
export function stopPreview() {
    stopSound();
    stopMotion();
}
export function preparePreview() {
    stopPreview();
    styleFace(document.documentElement, work.data.theme);
}
export function afterRender() {
    if (ui.page === 'motion' && ui.motionTab === 'title') previewDesk();
    // Align only the tab strip. Calling scrollIntoView here also scrolls the inspector.
    for (const strip of document.querySelectorAll('#main [data-tab-group]')) {
        if (strip.scrollWidth <= strip.clientWidth) continue;
        const active = strip.querySelector('[aria-pressed=true]');
        if (!active) continue;
        const outer = strip.getBoundingClientRect(),
            inner = active.getBoundingClientRect();
        if (inner.left < outer.left || inner.right > outer.right)
            strip.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
    }
    if (ui.jumpField) {
        const path = ui.jumpField;
        ui.jumpField = '';
        const el = document.querySelector(
            '[data-bind="' + CSS.escape(path) + '"],[data-field="' + CSS.escape(path) + '"]'
        );
        if (el) {
            const details = el.closest('details');
            if (details) details.open = true;
            el.focus({ preventScroll: true });
            el.scrollIntoView({ block: 'center' });
        }
    }
    if (ui.page === 'texts')
        $('.word-row[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
}
export function authorRefresh(input) {
    if (ui.page === 'texts') refreshText(input);
    else if (ui.page === 'sound') soundInput(input);
    else if (ui.page === 'theme') {
        preparePreview();
        refreshTheme(input);
    } else if (['motion', 'artwork'].includes(ui.page)) refreshVisual();
    else return false;
    return true;
}
export function authorEdit(path, value, input) {
    if (path.startsWith('@arrival.')) {
        const id = path.slice(9),
            list = work.data.sound.arrivals;
        work.data.sound.arrivals = value
            ? [...new Set([...list, id])]
            : list.filter((k) => k !== id);
        return true;
    }
    if (path.startsWith('@move-pool.')) {
        const [, key, id] = path.split('.');
        const group = work.data.limits.fist;
        group[key] = value ? [...group[key], id] : group[key].filter((item) => item !== id);
        return true;
    }
    return visualEdit(path, value);
}
export async function authorAction(act, key, el) {
    if (act === 'auth-clear-region') {
        ui.mapFocus = '';
        return true;
    }
    if (act === 'auth-set-icon') {
        mutate('更换控件图标', () => put('artwork.controls.' + ui.controlKey, key));
        return true;
    }
    if (act === 'auth-listen') {
        await listenTo(key);
        return false;
    }
    if (act === 'auth-sound-stop') {
        stopSound();
        return false;
    }
    if (act === 'auth-motion') {
        playMotion(key);
        return false;
    }
    if (act === 'auth-asset') return chooseAsset(el.dataset.kind, key);
    if (act === 'auth-reset-value') {
        mutate('恢复已保存值', () => put(key, copy(at(key, work.base))));
        return true;
    }
    return wordAction(act, key) || distributionAction(act, key, el);
}
