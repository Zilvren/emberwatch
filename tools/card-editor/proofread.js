import { work, currentPath } from './workshop.js';
import { esc, btn, modal, link, icon, $, all } from './forms.js';
import { textKeys, renderText } from '/shared/rule-text.js';
import { printSuitCard } from '/shared/suit-cards.js';
import { worldLabels } from './current-world.js';
import { fieldValues, renderedLine, textLabel } from './value-fields.js';

export function linksButton() {
    return btn('数值联动', 'proofread', 'link', '', 'proofread');
}

function bindings(data) {
    const items = [];
    function local(owner, title, path, line, values, page, target) {
        const keys = textKeys(line);
        if (!keys.length) return;
        items.push({
            owner,
            title,
            path,
            keys,
            page,
            target,
            visible: renderText(line, values),
            labels: keys.map((k) => (worldLabels[k] ?? k) + ' ' + (values[k] ?? '待填写')),
        });
    }
    data['four-suit-cards'].forEach((row, i) => {
        for (const plus of [false, true]) {
            const key = plus && row.upText ? 'upText' : 'text';
            let values = {};
            try {
                values = printSuitCard(row, plus);
            } catch {
                /* Missing values are reported by validation. */
            }
            local(
                row.name,
                plus ? '职业牌 · 升级' : '职业牌 · 普通',
                'four-suit-cards.' + i + '.' + key,
                row[key],
                values,
                'profession',
                row.code + (plus ? '_plus' : '')
            );
        }
    });
    for (const [id, trait] of Object.entries(data['suit-traits'].traits))
        local(
            data['suit-enemies'].enemies[id].title + ' · ' + trait.ability,
            '怪物能力',
            'suit-traits.traits.' + id + '.rule',
            trait.rule,
            trait,
            'bestiary',
            id
        );
    const add = (row, key, prefix, owner, title, page, target) => {
        const text = row?.[key];
        if (!text || !currentPath(prefix + '.' + key)) return;
        const keys = textKeys(text);
        if (!keys.length) return;
        const path = prefix + '.' + key;
        const values = fieldValues(path, data);
        const visible = renderedLine(path, data, values);
        const labels = keys.map((k) => textLabel(k) + ' ' + String(values[k] ?? '不可用'));
        items.push({ title, owner, path, keys, labels, visible, page, target });
    };
    data.cards.cards.forEach((card, i) => {
        for (const [key, title] of [
            ['tag', '分类标签'],
            ['summary', '简述'],
            ['text', '详情'],
        ])
            add(
                card,
                key,
                'cards.cards.' + i,
                card.name,
                title,
                card.role === 'supply' ? 'supplies' : 'cards',
                card.id
            );
    });
    data.camp.skills.forEach((s, i) =>
        add(s, 'effect', 'camp.skills.' + i, s.name, '技能', 'camp', 'skills')
    );
    const heart = data['starting-relics']?.warrior.arsenal_heart;
    if (heart) add(heart, 'effect', 'starting-relics.warrior.arsenal_heart', heart.name, '固有遗物', 'journey', 'warrior');
    for (const [id, r] of Object.entries(data.camp.relics))
        add(r, 'effect', 'camp.relics.' + id, r.name, '遗物', 'camp', 'relics');
    for (const [id, r] of Object.entries(data.extraction.relicChest.items)) {
        const key = 'extraction.relicChest.items.' + id;
        add(r, 'effect', key, r.name, '遗物宝箱', 'extraction', key + '.effect');
    }
    for (const [id, r] of Object.entries(data.camp.tasks))
        add(r, 'instruction', 'camp.tasks.' + id, r.title, '任务', 'camp', 'tasks');
    data.camp.dialogue.forEach((r, i) => {
        for (const key of ['next', 'line'])
            add(r, key, 'camp.dialogue.' + i, '话题 ' + (i + 1), '对话', 'camp', 'dialogue');
    });
    for (const k of ['text', 'tag'])
        add(
            data.rewards.spareParts,
            k,
            'rewards.spareParts',
            data.rewards.spareParts.name,
            '备用物资',
            'rewards',
            'rules'
        );
    for (const section of ['groups', 'labels']) {
        for (const [name, lines] of Object.entries(data.texts[section]))
            for (const key of Object.keys(lines))
                add(
                    lines,
                    key,
                    'texts.' + section + '.' + name,
                    name,
                    '文案库',
                    'texts',
                    section + '.' + name + '.' + key
                );
    }
    return items;
}

export function showLinks() {
    const rows = bindings(work.data);
    const sources = new Set(rows.flatMap((row) => row.keys));
    const html = rows
        .map(
            (r) => `<section class="copy-row" data-keywords="${esc([r.path, ...r.keys].join(' '))}">
        <div class="section-head"><h3>${esc(r.owner)}<small>${esc(r.title)}</small></h3>${link('打开', r.page, r.target)}</div>
        <p>${esc(r.visible)}</p>
        <div class="copy-chips">${r.labels.map((v) => `<span>${icon('link', 12)}${esc(v)}</span>`).join('')}</div>
    </section>`
        )
        .join('');
    const el = modal(
        '数值联动',
        `<div class="binding-heading">
        <p class="hint">${rows.length} 处文案使用 ${sources.size} 种引用。修改来源后自动更新，手动改写句子时可用「＋数值」插入引用。</p>
        <label class="search">${icon('search')}<input id="link-query" type="search" autocomplete="off" placeholder="搜索卡名、数值来源或文案…"></label>
    </div><div class="copy-rows">${html}</div><p id="links-empty" hidden>没有匹配的数值引用</p>`,
        '',
        'binding-dialog'
    );
    const search = $('#link-query', el),
        choices = all('.copy-row', el);
    search.oninput = () => {
        const q = search.value.trim().toLowerCase();
        for (const r of choices)
            r.hidden = !(r.textContent + ' ' + r.dataset.keywords).toLowerCase().includes(q);
        $('#links-empty', el).hidden = choices.some((r) => !r.hidden);
    };
    search.onkeydown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            el.close();
            return;
        }
        if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            e.stopPropagation();
            $('.copy-row:not([hidden]) button', el)?.click();
        }
    };
    search.focus();
}
