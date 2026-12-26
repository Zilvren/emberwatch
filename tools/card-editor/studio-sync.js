import { $, esc, modal, btn, note, notice } from './forms.js';
import { ui, work, tables, install, request } from './workshop.js';

const states = {
    current: 'Web 构建一致',
    outdated: 'Web 待构建',
    unknown: 'Web 未核对',
    missing: 'Web 未构建',
};
export function showBuild() {
    const build = ui.build;
    const el = $('#build-state');
    if (!el) return;
    el.dataset.state = ui.disconnected ? 'unknown' : build?.state;
    el.textContent = ui.disconnected ? '工坊离线' : states[build?.state] || '核对中';
    el.title = '项目文件与普通 Web 导出 · 点击查看差异';
}
export function buildDialog() {
    const b = ui.build || {};
    const list = [...(b.config || []), ...(b.engine || [])];
    const summary = {
        missing: '首次原生运行之前，需要先在项目目录执行 npm run build:web。',
        current: '本次 Web 导出的配置与磁盘内容一致。未保存的修改只会进入工坊运行。',
        unknown: '找不到与本次导出匹配的构建记录，无法确认普通游戏是否包含当前配置。',
        outdated:
            '项目变更尚未进入普通 Web 游戏。工坊会在新运行中载入配置草稿。脚本和原生资源变更需要重新构建。',
    };
    modal(
        '项目与 Web 导出',
        '<h3>' +
            esc(states[b.state]) +
            '</h3>' +
            note(summary[b.state] || '正在读取项目。') +
            (b.time ? note('上次核对的导出时间 ' + new Date(b.time).toLocaleString('zh-CN')) : '') +
            (list.length
                ? '<ul class="build-diff">' +
                  list.map((x) => '<li>' + esc(x) + '</li>').join('') +
                  '</ul>'
                : '') +
            note(
                '项目保存会保留修改前的备份。运行 npm run build:web 可更新普通游戏。已启动的运行保留启动时的数据。'
            ),
        btn('关闭', 'close-build', 'check', '', 'primary', 'data-close')
    );
}

// Reconcile external edits only against an unchanged browser revision. Never replace a live draft.
let checking = false;
export async function checkProject(render, status) {
    if (checking || !ui.ready || ui.saving || document.hidden) return;
    checking = true;
    const revisions = work.revisions;
    try {
        const next = await request('/api/studio/status');
        if (ui.saving || revisions !== work.revisions) return;
        ui.disconnected = false;
        ui.build = next.build;
        showBuild();
        if (next.issues?.length) {
            ui.issues = next.issues;
            status();
            return;
        }
        if (next.generation && next.generation !== ui.generation) {
            if ($('dialog[open]') || document.activeElement?.matches('input,textarea,select'))
                return;
            if (!work.dirty.length) {
                location.reload();
                return;
            }
            if (ui.notifiedGeneration !== next.generation) {
                ui.notifiedGeneration = next.generation;
                notice('工坊有更新。当前草稿已保留，保存后会载入新界面。');
            }
        }
        const keys = Object.keys(next.revisions).filter(
            (k) => next.revisions[k] !== work.revisions[k]
        );
        if (!keys.length) return;
        if ($('dialog[open]')) return;
        if (!work.dirty.length && document.activeElement?.matches('input,textarea,select')) return;
        if (!work.dirty.length) {
            const snapshot = await request('/api/studio');
            if (work.revisions !== revisions || ui.saving || $('dialog[open]')) return;
            if (!work.dirty.length) {
                install(snapshot);
                ui.conflict = false;
                render();
                notice('已重新读取 ' + keys.map((k) => tables[k] || k).join('、'));
                return;
            }
        }
        ui.conflict = true;
        ui.issues = ['项目文件已更新，请合并后继续。' + keys.map((k) => tables[k] || k).join('、')];
        status();
    } catch (error) {
        ui.disconnected = true;
        showBuild();
        if (error.status === 422) {
            ui.issues = error.issues || [error.message];
            status();
        }
    } finally {
        checking = false;
    }
}
