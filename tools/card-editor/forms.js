import { at, ui, work } from './workshop.js';
import { CARD_RULE_SIZES } from '/shared/card-types.js';
import { icon } from './icons.js';
export { icon };

export function sprite(group, key) {
    const { width, height, frames } = ui.authoring.atlas[group];
    if (!frames[key]) return icon('image', 30);
    const [x, y, w, h] = frames[key],
        file = group === 'controls' ? 'control-icons' : 'relic-objects';
    return `<i aria-hidden="true" class="sprite-panel" style="background-image:url('/art/${file}.png');background-position:${(x * 100) / (width - w)}% ${(y * 100) / (height - h)}%;background-size:${(width * 100) / w}% ${(height * 100) / h}%"></i>`;
}

export const esc = (value) =>
    String(value ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
export const $ = (s, root = document) => root.querySelector(s);
export const all = (s, root = document) => Array.from(root.querySelectorAll(s));
export const join = (list) => list.filter(Boolean).join('');
export const disabled = (yes) => (yes ? 'disabled' : '');
export const selected = (yes) => (yes ? 'aria-current="true"' : 'aria-current="false"');
export const item = (name, title, options = '') =>
    `<button type="button" class="icon-btn" title="${esc(title)}" aria-label="${esc(title)}" ${options}>${icon(name)}</button>`;
export const action = (name, title, act, value = '', more = '') =>
    item(name, title, `data-action="${act}" data-key="${esc(value)}" ${more}`);
export const btn = (title, act, name = '', value = '', classes = 'subtle', more = '') =>
    `<button class="btn ${classes}" data-action="${act}" data-key="${esc(value)}" ${more}>${name ? icon(name, 16) : ''}${esc(title)}</button>`;
export const link = (text, page, key = '', symbol = 'arrow') =>
    `<button class="jump" data-goto="${page}" data-target="${esc(key)}">${esc(text)}${icon(symbol, 14)}</button>`;
export function tabs(key, choices, kind = 'tabs') {
    return `<div class="${kind}" data-tab-group="${key}">${choices
        .map(
            ([val, label, name]) =>
                `<button data-ui="${key}" data-key="${esc(val)}" aria-pressed="${ui[key] === val}">${name ? icon(name, 16) : ''}${esc(label)}</button>`
        )
        .join('')}</div>`;
}
export const note = (text) => `<p class="hint">${esc(text)}</p>`;
export const sect = (title, body, extra = '') =>
    `<section class="section"><div class="section-head"><h3>${esc(title)}</h3>${extra}</div>${body}</section>`;
export const grid = (...values) => `<div class="fields">${join(values)}</div>`;
export const empty = (text, extra = '') =>
    `<div class="empty">${icon('search', 24)}<p>${esc(text)}</p>${extra}</div>`;
export const heading = (name, title, sub = '', extra = '') =>
    `<div class="page-heading"><div><h1>${icon(name, 21)}${esc(title)}</h1>${sub ? note(sub) : ''}</div><div class="inline">${extra}</div></div>`;
export const search = (key, placeholder, more = '') =>
    `<label class="search">${icon('search')}<input type="search" data-search="${key}" value="${esc(ui[key])}" aria-label="${esc(placeholder)}" placeholder="${esc(placeholder)}" autocomplete="off" ${more}></label>`;
export const small = (text) => `<small>${esc(text)}</small>`;
export const stat = (title, value, unit = '') =>
    `<div class="stat"><span>${esc(title)}</span><strong>${esc(value)}${small(unit)}</strong></div>`;
export function optionList(items, value) {
    const pairs = Array.isArray(items) ? items : Object.entries(items);
    return pairs
        .map(
            ([key, label]) =>
                `<option value="${esc(key)}" ${String(key) === String(value) ? 'selected' : ''}>${esc(label)}</option>`
        )
        .join('');
}
function attrs(label, path, opt) {
    const key = opt.field ?? path.replace(/^cards\.cards\.\d+\./, '');
    const changed =
        !path.startsWith('@') && JSON.stringify(at(path)) !== JSON.stringify(at(path, work.base));
    return `data-bind="${esc(path)}" data-field="${esc(key)}" aria-label="${esc(label)}" ${changed ? 'data-modified' : ''} ${opt.readonly ? 'disabled' : ''} ${opt.optional !== undefined ? `data-omit="${esc(opt.optional)}"` : ''} ${opt.attrs ?? ''}`;
}
function field(label, control, opt) {
    return `<label class="field ${opt.full ? 'full' : ''}"><span>${esc(label)}${opt.meta ? small(opt.meta) : ''}</span>${control}${opt.hint ? small(opt.hint) : ''}</label>`;
}
function valueOf(path, opt) {
    const v = Object.hasOwn(opt, 'value') ? opt.value : at(path);
    return v === undefined ? (opt.fallback ?? '') : v;
}
export function textField(label, path, opt = {}) {
    const value = esc(valueOf(path, opt));
    const common = `${attrs(label, path, opt)} placeholder="${esc(opt.placeholder)}" ${opt.max ? `maxlength="${opt.max}"` : ''} autocomplete="off"`;
    return field(
        label,
        opt.rows
            ? `<textarea rows="${opt.rows}" ${common}>${value}</textarea>`
            : `<input type="${opt.type ?? 'text'}" ${common} value="${value}">`,
        opt
    );
}
export function num(label, path, min = 0, max = 100000, opt = {}) {
    const value = valueOf(path, opt);
    const attr = attrs(label, path, opt);
    const step = opt.step ?? 1;
    const control = `<input type="number" inputmode="${step === 1 ? 'numeric' : 'decimal'}" ${attr} min="${min}" max="${max}" step="${step}" value="${esc(value)}" required>`;
    if (opt.plain) return field(label, control, opt);
    const stepButton = (delta) =>
        `<button tabindex="-1" type="button" aria-label="${delta === 1 ? '增加' : '减少'}${esc(label)}" data-step="${delta}" ${disabled(opt.readonly)}>${icon(delta === 1 ? 'plus' : 'minus', 14)}</button>`;
    // Separate the input from its step buttons so labels have a single interactive child.
    return `<div class="field ${opt.full ? 'full' : ''}"><span>${esc(label)}${opt.meta ? small(opt.meta) : ''}</span>
        <div class="stepper">${stepButton(-1)}${control}${stepButton(1)}</div>${opt.hint ? small(opt.hint) : ''}</div>`;
}
export function select(label, path, choices, opt = {}) {
    return field(
        label,
        `<select ${attrs(label, path, opt)}>${optionList(choices, valueOf(path, opt))}</select>`,
        opt
    );
}
export function ruleSizeField(label, path, opt = {}) {
    const empty = path.endsWith('.upRuleFontSize') ? '跟随普通版' : '自动';
    return select(label, path,
        [['', empty], ...CARD_RULE_SIZES.map(size => [size, size + ' 号'])],
        { ...opt, optional: '', attrs: 'data-number-choice' });
}
export function toggle(label, path, opt = {}) {
    return `<label class="toggle"><span>${esc(label)}${opt.hint ? small(opt.hint) : ''}</span><input type="checkbox" ${attrs(label, path, opt)} ${valueOf(path, opt) ? 'checked' : ''}><i aria-hidden="true"></i></label>`;
}
export function controlValue(input) {
    const value =
        input.type === 'checkbox'
            ? input.checked
            : input.type === 'number' || input.type === 'range'
              ? Number.isFinite(input.valueAsNumber)
                  ? input.valueAsNumber
                  : null
              : input.value;
    if (String(value) === input.dataset.omit) return undefined;
    return input.hasAttribute('data-number-choice') ? Number(value) : value;
}
export function reorder(list, index, move) {
    if (move === 'remove') list.splice(index, 1);
    else {
        const next = index + (move === 'up' ? -1 : 1);
        if (next >= 0 && next < list.length) [list[index], list[next]] = [list[next], list[index]];
    }
}
export function orderControls(act, index, count, allowEmpty = false) {
    return `<div class="order">${action('up', '上移', act, index, `data-move="up" ${disabled(index === 0)}`)}
        ${action('down', '下移', act, index, `data-move="down" ${disabled(index === count - 1)}`)}
        ${action('close', '移除', act, index, `data-move="remove" ${disabled(!allowEmpty && count === 1)}`)}</div>`;
}
export function uniqueId(base, ids) {
    const taken = new Set(ids);
    let i = 1;
    while (taken.has(base + '_' + i)) i++;
    return base + '_' + i;
}
export function notice(message, error = false) {
    const node = $('#notice');
    clearTimeout(notice.timer);
    node.innerHTML = icon(error ? 'alert' : 'check') + esc(message);
    node.classList.toggle('error', error);
    node.hidden = false;
    notice.timer = setTimeout(() => (node.hidden = true), error ? 6000 : 2650);
}
export function modal(title, content, buttons = '', name = '') {
    const el = $('#modal');
    el.className = name;
    el.innerHTML = `<header><h2 id="modal-title">${esc(title)}</h2>${item('close', '关闭', 'data-close')}</header>
        <div class="modal-body">${content}</div>${buttons ? `<footer>${buttons}</footer>` : ''}`;
    if (!el.open) el.showModal();
    $('.modal-body', el).scrollTop = 0;
    return el;
}
export function confirmAction(title, text, actionText = '确认删除') {
    return new Promise((resolve) => {
        const el = modal(
            title,
            `<p>${esc(text)}</p>`,
            `<button class="btn subtle" data-close>取消</button><button id="confirm-action" class="btn danger" data-confirm>${esc(actionText)}</button>`,
            'confirm'
        );
        el.returnValue = '';
        el.addEventListener('close', () => resolve(el.returnValue === 'yes'), { once: true });
    });
}
