if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
'use strict';
// Render C2 (multi-class C revision) and BC (B x C fusion) mockups at desktop 1440x900
// and mobile landscape 844x390, plus 2x2 finalist comparison sheets (00 / B / C2 / BC).
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const rootDir = __dirname;
const artDir = path.join(rootDir, 'art');
const viewDir = path.join(rootDir, 'view');

function toDataUri(filePath) {
    const ext = path.extname(filePath).toLowerCase() === '.jpg' ? 'image/jpeg' : 'image/png';
    return `data:${ext};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

const ICONS = {
    audio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4.5 9.2H8.4L13.6 5.2V18.8L8.4 14.8H4.5Z"/>
        <path d="M16.6 9.1C17.8 10.4 17.8 13.6 16.6 14.9"/>
        <path d="M19.1 6.8C21.2 9.4 21.2 14.6 19.1 17.2"/>
    </svg>`,
    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3.2"/>
        <path d="M19.4 13.5a7.7 7.7 0 0 0 .1-3l2-1.5-2-3.4-2.4.9a7.7 7.7 0 0 0-2.6-1.5L14 2.5h-4l-.5 2.5a7.7 7.7 0 0 0-2.6 1.5l-2.4-.9-2 3.4 2 1.5a7.7 7.7 0 0 0 0 3l-2 1.5 2 3.4 2.4-.9a7.7 7.7 0 0 0 2.6 1.5l.5 2.5h4l.5-2.5a7.7 7.7 0 0 0 2.6-1.5l2.4.9 2-3.4z"/>
    </svg>`,
    journal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 6.2C6 5.2 9.5 5.3 12 7C14.5 5.3 18 5.2 20.5 6.2V18.3C18 17.3 14.5 17.4 12 19.1C9.5 17.4 6 17.3 3.5 18.3Z"/>
        <path d="M12 7V19.1"/>
        <path d="M15.8 9.8H18.2M15.8 12.6H18.2"/>
    </svg>`,
    warehouse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 10.5C3.5 7.4 5.5 6 8.2 6H15.8C18.5 6 20.5 7.4 20.5 10.5V18.2H3.5Z"/>
        <path d="M3.5 11.2H20.5"/>
        <path d="M9.7 11.2V14.2H14.3V11.2"/>
        <path d="M8.2 6V18.2M15.8 6V18.2" opacity="0.65"/>
    </svg>`,
    keeper: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 4.2V19.2M8.2 19.2H15.8M5.2 7.8H18.8"/>
        <path d="M5.2 7.8L3.2 13.3H7.2Z"/>
        <path d="M18.8 7.8L16.8 13.3H20.8Z"/>
        <path d="M2.8 13.3C3.5 15.1 6.9 15.1 7.6 13.3"/>
        <path d="M16.4 13.3C17.1 15.1 20.5 15.1 21.2 13.3"/>
    </svg>`,
    skills: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 19.5V11.2M12 11.2L6.8 6.5M12 11.2L17.2 6.5"/>
        <circle cx="12" cy="19.5" r="1.7" fill="currentColor" stroke="none"/>
        <circle cx="6.8" cy="6.2" r="1.7" fill="currentColor" stroke="none"/>
        <circle cx="17.2" cy="6.2" r="1.7" fill="currentColor" stroke="none"/>
        <path d="M12 11.2L12 7.8" opacity="0.7"/>
        <circle cx="12" cy="5.2" r="1.35" fill="currentColor" stroke="none"/>
    </svg>`,
    chevronL: `<svg viewBox="0 0 12 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3.2L3.5 8L8.5 12.8"/></svg>`,
    chevronR: `<svg viewBox="0 0 12 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 3.2L8.5 8L3.5 12.8"/></svg>`,
};

const BG_POS = {
    C2: { desktop: '85% 50%', mobile: '50% 62%' },
    BC: { desktop: '78% 50%', mobile: '50% 68%' },
};

function buildHtml(variant, bgUri, mobile) {
    const pos = BG_POS[variant][mobile ? 'mobile' : 'desktop'];
    const commonCss = `
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body {
            width: 100%; height: 100%; overflow: hidden;
            background: #080c17;
            font-family: "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif;
            color: #f4ebd9;
            -webkit-font-smoothing: antialiased;
        }
        .canvas { position: relative; width: 100%; height: 100%; overflow: hidden; user-select: none; }
        .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: ${pos}; }
        .top-fade {
            position: absolute; top: 0; left: 0; right: 0;
            height: ${mobile ? 64 : 98}px;
            background: linear-gradient(180deg,
                rgba(8,12,23,0.82) 0%,
                rgba(8,12,23,0.56) 38%,
                rgba(8,12,23,0.20) 72%,
                rgba(8,12,23,0) 100%);
            pointer-events: none; z-index: 4;
        }
        .top-bar {
            position: absolute; top: 0; left: 0; right: 0;
            height: ${mobile ? 46 : 64}px;
            padding: 0 ${mobile ? 20 : 34}px;
            display: flex; align-items: center; justify-content: space-between;
            z-index: 6;
        }
        .status-group {
            display: flex; align-items: center; gap: ${mobile ? 12 : 18}px;
            font-size: ${mobile ? 13 : 16.5}px;
            letter-spacing: 0.06em;
            text-shadow: 0 2px 8px rgba(4, 7, 14, 0.92), 0 0 2px rgba(4, 7, 14, 0.9);
        }
        .status-item { display: inline-flex; align-items: baseline; gap: ${mobile ? 5 : 7}px; }
        .status-item .k { color: #b7afa4; font-size: ${mobile ? 12 : 14.5}px; }
        .status-item .v { color: #f4ebd9; font-variant-numeric: tabular-nums; font-weight: 500; }
        .status-item.accent .v { color: #e8cfa0; }
        .status-sep {
            width: 1px; height: ${mobile ? 12 : 15}px;
            background: linear-gradient(180deg, rgba(217,186,130,0), rgba(217,186,130,0.45), rgba(217,186,130,0));
        }
        .util-group { display: flex; align-items: center; gap: ${mobile ? 16 : 22}px; color: #efe3cc; }
        .util-btn {
            width: ${mobile ? 24 : 28}px; height: ${mobile ? 24 : 28}px;
            display: grid; place-items: center;
            filter: drop-shadow(0 2px 5px rgba(4,7,14,0.92));
            opacity: 0.94;
        }
        .util-btn svg { width: ${mobile ? 19 : 23}px; height: ${mobile ? 19 : 23}px; }

        .btn-04a {
            position: relative;
            display: inline-flex; align-items: center; justify-content: center;
            gap: ${mobile ? 7 : 9}px;
            background: rgba(16, 19, 28, 0.84);
            color: #f4ebd9;
            font-size: ${mobile ? 12.5 : 15.5}px;
            letter-spacing: 0.08em;
            padding: ${mobile ? '6px 12px' : '8px 16px'};
            clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px);
            box-shadow: inset 0 1px 0 rgba(218, 226, 236, 0.14);
        }
        .btn-04a-wrap {
            position: relative; display: inline-flex;
            filter: drop-shadow(0 5px 14px rgba(3, 5, 11, 0.78));
        }
        .btn-04a-wrap::before {
            content: ""; position: absolute; inset: 0;
            background: linear-gradient(180deg, #cfb082 0%, #9b7d56 48%, #6d5438 100%);
            clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px);
            pointer-events: none;
        }
        .btn-04a-wrap .btn-04a {
            margin: 1.2px;
            clip-path: polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0 calc(100% - 7px), 0 7px);
        }
        .btn-04a-wrap .btn-04a::after {
            content: ""; position: absolute; inset: 3px;
            border: 1px solid rgba(174, 144, 102, 0.28);
            clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
            pointer-events: none;
        }
        .btn-04a .ico { width: ${mobile ? 14 : 17}px; height: ${mobile ? 14 : 17}px; color: #d9ba82; flex: none; display: inline-flex; }
        .btn-04a .ico svg { width: 100%; height: 100%; }

        .cta-wrap {
            position: relative; display: inline-flex;
            filter: drop-shadow(0 8px 20px rgba(3, 5, 11, 0.85));
        }
        .cta-wrap::before {
            content: ""; position: absolute; inset: 0;
            background: linear-gradient(180deg, #ecd09c 0%, #c8a26a 45%, #84603a 100%);
            clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
        }
        .cta-inner {
            position: relative; margin: 1.6px;
            display: inline-flex; align-items: center; justify-content: center;
            gap: ${mobile ? 10 : 14}px;
            padding: ${mobile ? '9px 18px' : '13px 26px'};
            background: linear-gradient(180deg, rgba(44, 34, 26, 0.94) 0%, rgba(28, 22, 19, 0.95) 55%, rgba(20, 16, 16, 0.96) 100%);
            color: #f8efdc;
            font-size: ${mobile ? 14 : 18.5}px;
            font-weight: 500;
            letter-spacing: 0.14em;
            clip-path: polygon(9px 0, calc(100% - 9px) 0, 100% 9px, 100% calc(100% - 9px), calc(100% - 9px) 100%, 9px 100%, 0 calc(100% - 9px), 0 9px);
            box-shadow: inset 0 1px 0 rgba(246, 224, 178, 0.28);
            text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
        }
        .cta-inner::after {
            content: ""; position: absolute; inset: 3.5px;
            border: 1px solid rgba(217, 186, 130, 0.42);
            clip-path: polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px);
            pointer-events: none;
        }
        .cta-chev { width: ${mobile ? 8.5 : 10.5}px; height: ${mobile ? 11.5 : 14.5}px; color: #d9ba82; opacity: 0.92; display: inline-flex; }
        .cta-chev svg { width: 100%; height: 100%; }
    `;

    const topStatusHtml = `
        <div class="status-group">
            <span class="status-item"><span class="v">第 1 天</span></span>
            <span class="status-sep"></span>
            <span class="status-item accent"><span class="k">物资</span><span class="v">10</span></span>
            <span class="status-sep"></span>
            <span class="status-item"><span class="k">通关</span><span class="v">0</span></span>
        </div>
    `;
    const topUtilHtml = `
        <div class="util-group">
            <span class="util-btn">${ICONS.audio}</span>
            <span class="util-btn">${ICONS.settings}</span>
        </div>
    `;

    let variantCss = '';
    let bodyHtml = '';

    if (variant === 'C2') {
        // Multi-class C revision: removes splash-screen title feel, uses calm in-game camp day/status header on left rail
        variantCss = `
            .left-wash {
                position: absolute; top: 0; bottom: 0; left: 0;
                width: ${mobile ? 290 : 450}px;
                background: linear-gradient(90deg,
                    rgba(8, 11, 19, 0.86) 0%,
                    rgba(10, 13, 22, 0.72) 58%,
                    rgba(10, 13, 22, 0.24) 84%,
                    rgba(10, 13, 22, 0) 100%);
                pointer-events: none; z-index: 4;
            }
            .rail {
                position: absolute; top: 0; bottom: 0; left: 0;
                width: ${mobile ? 232 : 344}px;
                padding: ${mobile ? '18px 0 18px 22px' : '46px 0 46px 46px'};
                display: flex; flex-direction: column;
                justify-content: ${mobile ? 'space-between' : 'flex-start'};
                gap: ${mobile ? 0 : 74}px;
                z-index: 6;
            }
            .camp-head {
                display: flex; flex-direction: column; gap: ${mobile ? 5 : 9}px;
                width: ${mobile ? 188 : 254}px;
            }
            .camp-kicker {
                font-size: ${mobile ? 10.5 : 12.5}px;
                letter-spacing: 0.2em; color: #b7afa4;
            }
            .camp-day-row {
                display: flex; align-items: baseline; justify-content: space-between;
            }
            .camp-day {
                font-size: ${mobile ? 18 : 25}px;
                font-weight: 500; letter-spacing: 0.08em; color: #f4ebd9;
                text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85);
            }
            .camp-stats {
                display: flex; align-items: center; gap: ${mobile ? 10 : 14}px;
                font-size: ${mobile ? 12 : 14.5}px; color: #c7bfb4;
            }
            .camp-stats b { font-weight: 500; color: #e8cfa0; margin-left: 4px; font-variant-numeric: tabular-nums; }
            .camp-stats .clears b { color: #e6dfd4; }
            .camp-rule {
                display: flex; align-items: center; gap: 10px; margin-top: ${mobile ? 2 : 4}px;
            }
            .camp-rule i { flex: 1; height: 1px; background: linear-gradient(90deg, rgba(217,186,130,0.68), rgba(217,186,130,0.06)); }
            .camp-rule b { width: 5.5px; height: 5.5px; transform: rotate(45deg); border: 1px solid #d9ba82; background: rgba(217,186,130,0.22); }
            .menu-stack {
                display: flex; flex-direction: column;
                gap: ${mobile ? 9 : 16}px;
                width: ${mobile ? 188 : 254}px;
            }
            .rail .cta-wrap { width: 100%; }
            .rail .cta-inner {
                width: 100%; justify-content: space-between;
                padding: ${mobile ? '9px 14px' : '14px 20px'};
                font-size: ${mobile ? 14.5 : 19}px;
            }
            .nav-list {
                display: flex; flex-direction: column;
                margin-top: ${mobile ? 2 : 6}px;
                border-top: 1px solid rgba(196, 166, 118, 0.26);
            }
            .nav-item {
                display: flex; align-items: center; justify-content: space-between;
                padding: ${mobile ? '8px 8px 8px 4px' : '13px 10px 13px 6px'};
                border-bottom: 1px solid rgba(196, 166, 118, 0.18);
                color: #ede3d1;
                font-size: ${mobile ? 13 : 16.5}px;
                letter-spacing: 0.12em;
                text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
            }
            .nav-left { display: inline-flex; align-items: center; gap: ${mobile ? 9 : 13}px; }
            .nav-left .ico { width: ${mobile ? 15 : 18}px; height: ${mobile ? 15 : 18}px; color: #d5b47c; display: inline-flex; }
            .nav-left .ico svg { width: 100%; height: 100%; }
            .nav-arrow { width: 7px; height: 11px; color: rgba(217, 186, 130, 0.55); display: inline-flex; }
            .nav-arrow svg { width: 100%; height: 100%; }
            .top-bar { justify-content: flex-end; }
        `;
        bodyHtml = `
            <div class="left-wash"></div>
            <div class="top-fade"></div>
            <div class="top-bar">${topUtilHtml}</div>
            <aside class="rail">
                <div class="camp-head">
                    <div class="camp-kicker">焦土迷宫 · 营地</div>
                    <div class="camp-day-row">
                        <span class="camp-day">第 1 天</span>
                    </div>
                    <div class="camp-stats">
                        <span>物资<b>10</b></span>
                        <span class="status-sep"></span>
                        <span class="clears">通关<b>0</b></span>
                    </div>
                    <div class="camp-rule"><b></b><i></i></div>
                </div>
                <div class="menu-stack">
                    <div class="cta-wrap">
                        <div class="cta-inner">
                            <span class="cta-chev">${ICONS.chevronL}</span>
                            <span>进入迷宫</span>
                            <span class="cta-chev">${ICONS.chevronR}</span>
                        </div>
                    </div>
                    <nav class="nav-list">
                        <div class="nav-item"><span class="nav-left"><span class="ico">${ICONS.skills}</span><span>技能树</span></span><span class="nav-arrow">${ICONS.chevronR}</span></div>
                        <div class="nav-item"><span class="nav-left"><span class="ico">${ICONS.journal}</span><span>日志</span></span><span class="nav-arrow">${ICONS.chevronR}</span></div>
                        <div class="nav-item"><span class="nav-left"><span class="ico">${ICONS.keeper}</span><span>遗物商店</span></span><span class="nav-arrow">${ICONS.chevronR}</span></div>
                        <div class="nav-item"><span class="nav-left"><span class="ico">${ICONS.warehouse}</span><span>仓库</span></span><span class="nav-arrow">${ICONS.chevronR}</span></div>
                    </nav>
                </div>
            </aside>
        `;
    } else if (variant === 'BC') {
        // B x C fusion: open-air lookout + warm prep table + 5 spacious class-neutral hotspots well above bottom edge
        const coords = mobile
            ? {
                  skills: ['22.0%', '58.0%'],
                  journal: ['29.5%', '89.5%'],
                  keeper: ['50.5%', '88.0%'],
                  warehouse: ['86.5%', '84.5%'],
                  gate: ['82.5%', '39.0%'],
              }
            : {
                  skills: ['15.8%', '61.5%'],
                  journal: ['24.1%', '89.0%'],
                  keeper: ['47.4%', '87.5%'],
                  warehouse: ['87.2%', '85.5%'],
                  gate: ['83.0%', '43.5%'],
              };
        variantCss = `
            .hotspot {
                position: absolute; transform: translate(-50%, -50%);
                z-index: 6; display: flex; flex-direction: column; align-items: center;
            }
            .pin-dot {
                width: ${mobile ? 5 : 6}px; height: ${mobile ? 5 : 6}px;
                background: #e5c68f; transform: rotate(45deg);
                box-shadow: 0 0 8px rgba(235, 200, 130, 0.7), 0 1px 3px rgba(0,0,0,0.85);
                margin-bottom: ${mobile ? 4 : 5}px;
            }
        `;
        bodyHtml = `
            <div class="top-fade"></div>
            <div class="top-bar">${topStatusHtml}${topUtilHtml}</div>
            <div class="hotspot" style="left:${coords.skills[0]};top:${coords.skills[1]};">
                <span class="pin-dot"></span>
                <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.skills}</span><span>技能树</span></div></div>
            </div>
            <div class="hotspot" style="left:${coords.journal[0]};top:${coords.journal[1]};">
                <span class="pin-dot"></span>
                <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.journal}</span><span>日志</span></div></div>
            </div>
            <div class="hotspot" style="left:${coords.keeper[0]};top:${coords.keeper[1]};">
                <span class="pin-dot"></span>
                <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.keeper}</span><span>遗物商店</span></div></div>
            </div>
            <div class="hotspot" style="left:${coords.warehouse[0]};top:${coords.warehouse[1]};">
                <span class="pin-dot"></span>
                <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.warehouse}</span><span>仓库</span></div></div>
            </div>
            <div class="hotspot" style="left:${coords.gate[0]};top:${coords.gate[1]};">
                <div class="cta-wrap">
                    <div class="cta-inner">
                        <span class="cta-chev">${ICONS.chevronL}</span>
                        <span>进入迷宫</span>
                        <span class="cta-chev">${ICONS.chevronR}</span>
                    </div>
                </div>
            </div>
        `;
    }

    return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><style>${commonCss}${variantCss}</style></head>
<body><div class="canvas"><img class="bg" src="${bgUri}" alt="">${bodyHtml}</div></body></html>`;
}

function buildFinalistsSheetHtml(mode) {
    const isMobile = mode === 'mobile';
    const items = [
        {
            id: '00',
            title: '现版实机对照',
            tag: 'D1 外墙＋硬顶栏＋左侧堆叠浮标',
            img: toDataUri(path.join(viewDir, isMobile ? '00-mobile.png' : '00-desktop.png')),
            note: '当前 Web Desktop 实机基线，用于参照空间呼吸感、画风与横屏防误触提升。',
        },
        {
            id: 'B',
            title: '晨雾林台',
            tag: '全露天 M3 营地 ＋ 五处场景直点',
            img: toDataUri(path.join(viewDir, isMobile ? 'B-mobile.png' : 'B-desktop.png')),
            note: '最贴近「回到门外营地」的开阔自然感，五处物件全职业通用；近景偏冷峻石坪，无暖灯长案。',
        },
        {
            id: 'C2',
            title: '拱廊整备桌（多职业修正）',
            tag: '去魔术师牌骰＋去标题页感 ＋ 左侧 04A 竖栏',
            img: toDataUri(path.join(viewDir, isMobile ? 'C2-mobile.png' : 'C2-desktop.png')),
            note: '移除牌/骰/筹码改为全职业通用营地桌（桌面中央留空可供未来按当前职业动态放遗物）；左侧竖栏最利落且扩展性最强。',
        },
        {
            id: 'BC',
            title: '悬廊星案（B×C 融合版）',
            tag: '全露天俯瞰星辉高台 ＋ 暖灯整备长案 ＋ 场景直点',
            img: toDataUri(path.join(viewDir, isMobile ? 'BC-mobile.png' : 'BC-desktop.png')),
            note: '融合 B 的全幅夜空＋五处直点沉浸感与 C 的星辉高台远眺＋暖灯整备桌安全感；全职业通用，横屏底部留出清晰安全区。',
        },
    ];
    const ratio = isMobile ? '844 / 390' : '1440 / 900';
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:#0c1018;color:#f4ebd9;font-family:"Noto Serif SC","Songti SC","Microsoft YaHei",serif;padding:28px 34px 32px;width:1920px}
        header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid #594b3b;padding-bottom:14px;margin-bottom:22px}
        h1{font-size:26px;font-weight:600;letter-spacing:.08em}
        h1 span{color:#d9ba82;font-family:Georgia,serif;letter-spacing:.22em;padding-right:16px;margin-right:16px;border-right:1px solid #6b5944}
        header small{font-family:"Microsoft YaHei",sans-serif;font-size:14px;color:#aeb5be}
        .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:22px}
        .card{background:#141a24;border:1px solid #303a47;overflow:hidden;display:flex;flex-direction:column}
        .card.base{border-color:#685742}
        .card.fusion{border-color:#5b8a7d}
        .cap{display:flex;justify-content:space-between;align-items:baseline;padding:12px 16px;gap:12px;border-bottom:1px solid #242d3a}
        .cap strong{font-size:20px;letter-spacing:.05em;white-space:nowrap}
        .cap b{font-family:Georgia,serif;color:#d9ba82;margin-right:10px}
        .cap span{font-family:"Microsoft YaHei",sans-serif;font-size:13px;color:#9ecfc2;text-align:right}
        .frame{width:100%;aspect-ratio:${ratio};background:#080b12;overflow:hidden}
        .frame img{width:100%;height:100%;object-fit:cover;display:block}
        .note{padding:11px 16px 13px;font-family:"Microsoft YaHei",sans-serif;font-size:13.5px;line-height:1.55;color:#c7cfd9;border-top:1px solid #202834}
    </style></head><body>
        <header>
            <h1><span>THE END</span>主界面决选 · B / C'（多职业修正）/ BC（融合版）三选一（${isMobile ? '手机横屏 844×390' : '桌面 1440×900'}）</h1>
            <small>全部按多职业通用设计 · 对齐 M3 幻想手绘环境 ＋ 04A 细线界面 ＋ 顶栏 B 渐隐 · 2026-12-23</small>
        </header>
        <div class="grid">
            ${items
                .map(
                    (it) => `<div class="card${it.id === '00' ? ' base' : it.id === 'BC' ? ' fusion' : ''}">
                <div class="cap"><strong><b>${it.id}</b>${it.title}</strong><span>${it.tag}</span></div>
                <div class="frame"><img src="${it.img}" alt="${it.id}"></div>
                <div class="note">${it.note}</div>
            </div>`
                )
                .join('')}
        </div>
    </body></html>`;
}

async function main() {
    fs.mkdirSync(viewDir, { recursive: true });
    const executablePath =
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
        [
            chromium.executablePath(),
            'C:/Program Files/Google/Chrome/Application/chrome.exe',
            'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        ].find((p) => p && fs.existsSync(p));
    const browser = await chromium.launch({ executablePath });
    try {
        for (const v of ['C2', 'BC']) {
            const bgUri = toDataUri(path.join(artDir, `${v}-clean.png`));
            for (const [label, width, height, mobile] of [
                ['desktop', 1440, 900, false],
                ['mobile', 844, 390, true],
            ]) {
                const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
                await page.setContent(buildHtml(v, bgUri, mobile), { waitUntil: 'load' });
                await page.waitForTimeout(80);
                const out = path.join(viewDir, `${v}-${label}.png`);
                await page.screenshot({ path: out });
                await page.close();
                console.log('Rendered', path.basename(out), width + 'x' + height);
            }
        }
        for (const mode of ['desktop', 'mobile']) {
            const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
            await page.setContent(buildFinalistsSheetHtml(mode), { waitUntil: 'load' });
            await page.waitForTimeout(80);
            const h = await page.evaluate(() => document.body.scrollHeight);
            await page.setViewportSize({ width: 1920, height: h });
            const out = path.join(rootDir, mode === 'desktop' ? 'finalists-desktop.jpg' : 'finalists-mobile.jpg');
            await page.screenshot({ path: out, type: 'jpeg', quality: 92 });
            await page.close();
            console.log('Rendered sheet', path.basename(out), '1920x' + h);
        }
    } finally {
        await browser.close();
    }
}

main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
