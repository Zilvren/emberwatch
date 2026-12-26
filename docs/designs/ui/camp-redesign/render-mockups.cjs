if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
'use strict';
// Render A-D main screen redesign mockups with exact 04A fine-line UI + Top Rail B fade
// at both desktop (1440x900) and mobile landscape (844x390), plus overview contact sheets.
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

// 04A fine-line SVG icons matching docs/designs/ui/battle-hud/metal.js aesthetics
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
    gate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6.2 20V9.5L12 4.6L17.8 9.5V20"/>
        <path d="M9.4 20V11.6L12 9.4L14.6 11.6V20" opacity="0.8"/>
        <path d="M4.2 20H19.8"/>
    </svg>`,
    chevronL: `<svg viewBox="0 0 12 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3.2L3.5 8L8.5 12.8"/></svg>`,
    chevronR: `<svg viewBox="0 0 12 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 3.2L8.5 8L3.5 12.8"/></svg>`,
};

const BG_POS = {
    A: { desktop: '50% 50%', mobile: '50% 58%' },
    B: { desktop: '62% 50%', mobile: '50% 62%' },
    C: { desktop: '85% 50%', mobile: '50% 62%' },
    D: { desktop: '50% 50%', mobile: '50% 54%' },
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
        .canvas {
            position: relative; width: 100%; height: 100%; overflow: hidden;
            user-select: none;
        }
        .bg {
            position: absolute; inset: 0; width: 100%; height: 100%;
            object-fit: cover; object-position: ${pos};
        }
        /* Top Rail B exact fade matching assets/config/presentation/battle-hud.json (rgb 8,12,23 opacity ~0.82) */
        .top-fade {
            position: absolute; top: 0; left: 0; right: 0;
            height: ${mobile ? 66 : 98}px;
            background: linear-gradient(180deg,
                rgba(8,12,23,0.82) 0%,
                rgba(8,12,23,0.58) 38%,
                rgba(8,12,23,0.22) 72%,
                rgba(8,12,23,0) 100%);
            pointer-events: none;
            z-index: 4;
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
        .util-group {
            display: flex; align-items: center; gap: ${mobile ? 16 : 22}px;
            color: #efe3cc;
        }
        .util-btn {
            width: ${mobile ? 24 : 28}px; height: ${mobile ? 24 : 28}px;
            display: grid; place-items: center;
            filter: drop-shadow(0 2px 5px rgba(4,7,14,0.92));
            opacity: 0.94;
        }
        .util-btn svg { width: ${mobile ? 19 : 23}px; height: ${mobile ? 19 : 23}px; }

        /* 04A chamfered obsidian & antique-copper components */
        .btn-04a {
            position: relative;
            display: inline-flex; align-items: center; justify-content: center;
            gap: ${mobile ? 7 : 10}px;
            background: rgba(20, 21, 29, 0.84);
            color: #f4ebd9;
            font-size: ${mobile ? 13 : 16.5}px;
            letter-spacing: 0.08em;
            padding: ${mobile ? '8px 14px' : '11px 20px'};
            clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px);
            box-shadow: inset 0 1px 0 rgba(218, 226, 236, 0.14);
        }
        .btn-04a-wrap {
            position: relative; display: inline-flex;
            filter: drop-shadow(0 5px 14px rgba(3, 5, 11, 0.72));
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
        .btn-04a .ico {
            width: ${mobile ? 15 : 18}px; height: ${mobile ? 15 : 18}px;
            color: #d9ba82; flex: none; display: inline-flex;
        }
        .btn-04a .ico svg { width: 100%; height: 100%; }

        /* Primary CTA: matches battle 04A End Turn button grammar */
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
            padding: ${mobile ? '10px 20px' : '14px 30px'};
            background: linear-gradient(180deg, rgba(44, 34, 26, 0.94) 0%, rgba(28, 22, 19, 0.95) 55%, rgba(20, 16, 16, 0.96) 100%);
            color: #f8efdc;
            font-size: ${mobile ? 15 : 19.5}px;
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
        .cta-chev {
            width: ${mobile ? 9 : 11}px; height: ${mobile ? 12 : 15}px;
            color: #d9ba82; opacity: 0.92; display: inline-flex;
        }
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

    if (variant === 'A') {
        // Direction A: Bottom unified 04A dock bar + Right-bottom primary CTA (aligned to battle End Turn)
        variantCss = `
            .bottom-fade {
                position: absolute; left: 0; right: 0; bottom: 0;
                height: ${mobile ? 92 : 140}px;
                background: linear-gradient(0deg, rgba(8,11,20,0.78) 0%, rgba(8,11,20,0.36) 52%, rgba(8,11,20,0) 100%);
                pointer-events: none; z-index: 4;
            }
            .dock-row {
                position: absolute; left: ${mobile ? 20 : 38}px; right: ${mobile ? 20 : 38}px;
                bottom: ${mobile ? 16 : 30}px;
                display: flex; align-items: center; justify-content: space-between;
                z-index: 6;
            }
            .dock-group-wrap {
                position: relative; display: inline-flex;
                filter: drop-shadow(0 7px 18px rgba(3, 5, 11, 0.8));
            }
            .dock-group-wrap::before {
                content: ""; position: absolute; inset: 0;
                background: linear-gradient(180deg, rgba(212,181,132,0.78) 0%, rgba(146,118,82,0.68) 55%, rgba(92,72,49,0.72) 100%);
                clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
            }
            .dock-group {
                position: relative; margin: 1.2px;
                display: inline-flex; align-items: stretch;
                background: rgba(18, 20, 29, 0.88);
                clip-path: polygon(9px 0, calc(100% - 9px) 0, 100% 9px, 100% calc(100% - 9px), calc(100% - 9px) 100%, 9px 100%, 0 calc(100% - 9px), 0 9px);
                box-shadow: inset 0 1px 0 rgba(226, 232, 240, 0.14);
            }
            .dock-item {
                display: inline-flex; align-items: center; gap: ${mobile ? 7 : 10}px;
                padding: ${mobile ? '10px 16px' : '14px 24px'};
                font-size: ${mobile ? 13 : 16.5}px;
                letter-spacing: 0.08em; color: #efe5d3;
                position: relative;
            }
            .dock-item + .dock-item::before {
                content: ""; position: absolute; left: 0; top: 22%; bottom: 22%; width: 1px;
                background: linear-gradient(180deg, rgba(206,174,124,0), rgba(206,174,124,0.45), rgba(206,174,124,0));
            }
            .dock-item .ico { width: ${mobile ? 15 : 18}px; height: ${mobile ? 15 : 18}px; color: #d9ba82; display: inline-flex; }
            .dock-item .ico svg { width: 100%; height: 100%; }
        `;
        bodyHtml = `
            <div class="top-fade"></div>
            <div class="top-bar">${topStatusHtml}${topUtilHtml}</div>
            <div class="bottom-fade"></div>
            <div class="dock-row">
                <div class="dock-group-wrap">
                    <div class="dock-group">
                        <div class="dock-item"><span class="ico">${ICONS.journal}</span><span>日志</span></div>
                        <div class="dock-item"><span class="ico">${ICONS.warehouse}</span><span>仓库</span></div>
                        <div class="dock-item"><span class="ico">${ICONS.keeper}</span><span>遗物商店</span></div>
                        <div class="dock-item"><span class="ico">${ICONS.skills}</span><span>技能树</span></div>
                    </div>
                </div>
                <div class="cta-wrap">
                    <div class="cta-inner">
                        <span class="cta-chev">${ICONS.chevronL}</span>
                        <span>进入迷宫</span>
                        <span class="cta-chev">${ICONS.chevronR}</span>
                    </div>
                </div>
            </div>
        `;
    } else if (variant === 'B') {
        // Direction B: Open-air M3 Sanctuary + refined 04A spatial scene hotspots
        // Coordinates carefully tuned to B-clean.png (1344x756) under 62% 50% desktop / 50% 62% mobile cover
        const coords = mobile
            ? {
                  skills: ['19.5%', '60.5%'],
                  journal: ['27.5%', '87.5%'],
                  keeper: ['64.5%', '87.5%'],
                  warehouse: ['86.5%', '84.5%'],
                  gate: ['69.0%', '39.0%'],
              }
            : {
                  skills: ['17.5%', '60.5%'],
                  journal: ['26.0%', '91.5%'],
                  keeper: ['66.5%', '92.5%'],
                  warehouse: ['87.5%', '86.0%'],
                  gate: ['70.0%', '43.5%'],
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
            .btn-04a {
                padding: ${mobile ? '6px 12px' : '8px 16px'};
                font-size: ${mobile ? 12.5 : 15.5}px;
                background: rgba(16, 19, 28, 0.80);
            }
            .cta-inner {
                padding: ${mobile ? '9px 18px' : '12px 26px'};
                font-size: ${mobile ? 14 : 18.5}px;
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
    } else if (variant === 'C') {
        // Direction C: Magician's Stone-Arch Prep Table + Left translucent vertical 04A menu rail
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
                width: ${mobile ? 226 : 340}px;
                padding: ${mobile ? '18px 0 18px 22px' : '56px 0 48px 48px'};
                display: flex; flex-direction: column; justify-content: ${mobile ? 'space-between' : 'flex-start'};
                gap: ${mobile ? 0 : 96}px;
                z-index: 6;
            }
            .brand {
                display: flex; flex-direction: column; gap: ${mobile ? 6 : 10}px;
            }
            .brand-en {
                font-family: Georgia, "Times New Roman", serif;
                font-size: ${mobile ? 18 : 27}px;
                letter-spacing: 0.28em;
                color: #f4ebd9;
                text-shadow: 0 2px 12px rgba(0, 0, 0, 0.85);
            }
            .brand-rule {
                display: flex; align-items: center; gap: 10px;
                width: ${mobile ? 148 : 210}px;
            }
            .brand-rule i {
                flex: 1; height: 1px;
                background: linear-gradient(90deg, rgba(217,186,130,0.75), rgba(217,186,130,0.08));
            }
            .brand-rule b {
                width: 6px; height: 6px; transform: rotate(45deg);
                border: 1px solid #d9ba82; background: rgba(217,186,130,0.22);
            }
            .brand-sub {
                font-size: ${mobile ? 11 : 13}px;
                letter-spacing: 0.22em; color: #b7afa4;
            }
            .menu-stack {
                display: flex; flex-direction: column;
                gap: ${mobile ? 10 : 16}px;
                width: ${mobile ? 186 : 254}px;
            }
            .rail .cta-wrap { width: 100%; }
            .rail .cta-inner {
                width: 100%; justify-content: space-between;
                padding: ${mobile ? '9px 14px' : '14px 20px'};
                font-size: ${mobile ? 14.5 : 19}px;
            }
            .nav-list {
                display: flex; flex-direction: column;
                margin-top: ${mobile ? 4 : 8}px;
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
            .rail-foot {
                font-size: ${mobile ? 11 : 13}px;
                color: #a9a198; letter-spacing: 0.1em;
                display: ${mobile ? 'none' : 'flex'}; align-items: center; gap: 10px;
            }
            .rail-foot::before {
                content: ""; width: 18px; height: 1px; background: rgba(217,186,130,0.45);
            }
            .top-right-all {
                display: flex; align-items: center; gap: ${mobile ? 16 : 26}px;
            }
            .top-bar { justify-content: flex-end; }
        `;
        bodyHtml = `
            <div class="left-wash"></div>
            <div class="top-fade"></div>
            <div class="top-bar">
                <div class="top-right-all">
                    ${topStatusHtml}
                    <span class="status-sep"></span>
                    ${topUtilHtml}
                </div>
            </div>
            <aside class="rail">
                <div class="brand">
                    <div class="brand-en">THE END</div>
                    <div class="brand-rule"><b></b><i></i></div>
                    <div class="brand-sub">焦土迷宫 · 营地</div>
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
    } else if (variant === 'D') {
        // Direction D: Monumental Gate + Centered Gate CTA + Symmetric Bottom-Corner Pairs
        variantCss = `
            .bottom-fade {
                position: absolute; left: 0; right: 0; bottom: 0;
                height: ${mobile ? 88 : 136}px;
                background: linear-gradient(0deg, rgba(8,11,20,0.72) 0%, rgba(8,11,20,0.24) 55%, rgba(8,11,20,0) 100%);
                pointer-events: none; z-index: 4;
            }
            .center-cta {
                position: absolute; left: 50%; top: ${mobile ? '50.5%' : '52.5%'};
                transform: translate(-50%, -50%);
                z-index: 6;
                display: flex; flex-direction: column; align-items: center; gap: ${mobile ? 6 : 10}px;
            }
            .cta-ornament {
                display: flex; align-items: center; gap: 8px;
                width: ${mobile ? 110 : 150}px; opacity: 0.72;
            }
            .cta-ornament i { flex: 1; height: 1px; background: linear-gradient(90deg, rgba(217,186,130,0), rgba(217,186,130,0.75), rgba(217,186,130,0)); }
            .cta-ornament b { width: 5px; height: 5px; transform: rotate(45deg); background: #e0c188; }
            .corner-row {
                position: absolute; left: ${mobile ? 20 : 38}px; right: ${mobile ? 20 : 38}px;
                bottom: ${mobile ? 16 : 30}px;
                display: flex; align-items: center; justify-content: space-between;
                z-index: 6;
            }
            .corner-pair {
                display: flex; align-items: center; gap: ${mobile ? 10 : 14}px;
            }
            .btn-04a {
                min-width: ${mobile ? 96 : 128}px;
                padding: ${mobile ? '9px 14px' : '12px 20px'};
            }
        `;
        bodyHtml = `
            <div class="top-fade"></div>
            <div class="top-bar">${topStatusHtml}${topUtilHtml}</div>
            <div class="bottom-fade"></div>
            <div class="center-cta">
                <div class="cta-wrap">
                    <div class="cta-inner">
                        <span class="cta-chev">${ICONS.chevronL}</span>
                        <span>进入迷宫</span>
                        <span class="cta-chev">${ICONS.chevronR}</span>
                    </div>
                </div>
                <div class="cta-ornament"><i></i><b></b><i></i></div>
            </div>
            <div class="corner-row">
                <div class="corner-pair">
                    <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.journal}</span><span>日志</span></div></div>
                    <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.warehouse}</span><span>仓库</span></div></div>
                </div>
                <div class="corner-pair">
                    <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.skills}</span><span>技能树</span></div></div>
                    <div class="btn-04a-wrap"><div class="btn-04a"><span class="ico">${ICONS.keeper}</span><span>遗物商店</span></div></div>
                </div>
            </div>
        `;
    }

    return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><style>${commonCss}${variantCss}</style></head>
<body><div class="canvas"><img class="bg" src="${bgUri}" alt="">${bodyHtml}</div></body></html>`;
}

function buildOverviewSheetHtml(mode) {
    const isMobile = mode === 'mobile';
    const items = [
        {
            id: '00',
            title: '现版实机对照',
            tag: 'D1 外墙＋硬顶栏＋左侧堆叠浮标',
            img: toDataUri(path.join(viewDir, isMobile ? '00-mobile.png' : '00-desktop.png')),
        },
        {
            id: 'A',
            title: '高崖星庭',
            tag: 'M3 远眺地标 ＋ 底部 04A 功能坞 ＋ 右下出发',
            img: toDataUri(path.join(viewDir, isMobile ? 'A-mobile.png' : 'A-desktop.png')),
        },
        {
            id: 'B',
            title: '晨雾林台',
            tag: 'M3 露天高台营地 ＋ 疏散化场景轻浮标',
            img: toDataUri(path.join(viewDir, isMobile ? 'B-mobile.png' : 'B-desktop.png')),
        },
        {
            id: 'C',
            title: '帷幕整备案',
            tag: '魔术师长桌＋拱门远景 ＋ 左侧 04A 竖向菜单',
            img: toDataUri(path.join(viewDir, isMobile ? 'C-mobile.png' : 'C-desktop.png')),
        },
        {
            id: 'D',
            title: '门庭石阶',
            tag: '山崖巨门仪式感 ＋ 中央门洞主入口＋底角对称',
            img: toDataUri(path.join(viewDir, isMobile ? 'D-mobile.png' : 'D-desktop.png')),
        },
    ];
    const ratio = isMobile ? '844 / 390' : '1440 / 900';
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:#0e121a;color:#f4ebd9;font-family:"Noto Serif SC","Songti SC","Microsoft YaHei",serif;padding:28px 34px 30px;width:1920px}
        header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid #594b3b;padding-bottom:14px;margin-bottom:20px}
        h1{font-size:26px;font-weight:600;letter-spacing:.08em}
        h1 span{color:#d9ba82;font-family:Georgia,serif;letter-spacing:.22em;padding-right:16px;margin-right:16px;border-right:1px solid #6b5944}
        header small{font-family:"Microsoft YaHei",sans-serif;font-size:14px;color:#aeb5be}
        .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
        .grid.first-wide .card:first-child{grid-column:span 1}
        .card{background:#151a24;border:1px solid #303a47;overflow:hidden}
        .card.base{border-color:#685742}
        .cap{display:flex;justify-content:space-between;align-items:baseline;padding:10px 14px;gap:10px;border-bottom:1px solid #252e3a}
        .cap strong{font-size:18px;letter-spacing:.06em;white-space:nowrap}
        .cap b{font-family:Georgia,serif;color:#d9ba82;margin-right:9px}
        .cap span{font-family:"Microsoft YaHei",sans-serif;font-size:12.5px;color:#b2bcc7;text-align:right}
        .frame{width:100%;aspect-ratio:${ratio};background:#090c14;overflow:hidden}
        .frame img{width:100%;height:100%;object-fit:cover;display:block}
        .note-card{background:#121721;border:1px dashed #3d4857;padding:22px 24px;display:flex;flex-direction:column;justify-content:space-between}
        .note-card h2{font-size:19px;color:#e8c990;letter-spacing:.08em;margin-bottom:12px}
        .note-card ul{list-style:none;display:flex;flex-direction:column;gap:10px;font-family:"Microsoft YaHei",sans-serif;font-size:13.5px;line-height:1.6;color:#cfd5dc}
        .note-card li b{color:#f4ebd9}
        .note-foot{font-family:"Microsoft YaHei",sans-serif;font-size:12.5px;color:#929ca8;border-top:1px solid #26303d;padding-top:12px;margin-top:14px}
    </style></head><body>
        <header>
            <h1><span>THE END</span>主界面重设计 · 四方向构图与界面对照（${isMobile ? '手机横屏 844×390' : '桌面 1440×900'}）</h1>
            <small>保留五大核心入口 · 对齐 M3 幻想手绘环境 ＋ 04A 细线界面 ＋ 顶栏 B 渐隐 · 2026-12-23 方向候选</small>
        </header>
        <div class="grid">
            ${items
                .map(
                    (it) => `<div class="card${it.id === '00' ? ' base' : ''}">
                <div class="cap"><strong><b>${it.id}</b>${it.title}</strong><span>${it.tag}</span></div>
                <div class="frame"><img src="${it.img}" alt="${it.id}"></div>
            </div>`
                )
                .join('')}
            <div class="note-card">
                <div>
                    <h2>本轮方向挑选重点</h2>
                    <ul>
                        <li><b>A 高崖星庭</b>：场景与 UI 彻底解耦，90% 留给 M3 幻想大景，右下「进入迷宫」对齐战斗「结束回合」肌肉记忆。</li>
                        <li><b>B 晨雾林台</b>：保留“点击营地物件”的沉浸感，把旧灰墙升级为 M3 自然高台，五个热点充分疏散防误触。</li>
                        <li><b>C 帷幕整备案</b>：融入魔术师职业身份（纸牌、四面骰、筹码、手记），经典左侧 04A 竖栏与右景分区最利落。</li>
                        <li><b>D 门庭石阶</b>：保留面向迷宫巨门的仪式感，以 M3 山崖＋EF3 石门重构，四辅助入口退至左右底角。</li>
                    </ul>
                </div>
                <div class="note-foot">独立概念试配 · 未修改游戏代码或正式美术规范 · 选定方向后再做细节深化与实机接入</div>
            </div>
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
        const variants = ['A', 'B', 'C', 'D'];
        for (const v of variants) {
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
        // Render desktop and mobile overview contact sheets
        for (const mode of ['desktop', 'mobile']) {
            const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
            await page.setContent(buildOverviewSheetHtml(mode), { waitUntil: 'load' });
            await page.waitForTimeout(80);
            const h = await page.evaluate(() => document.body.scrollHeight);
            await page.setViewportSize({ width: 1920, height: h });
            const out = path.join(rootDir, mode === 'desktop' ? 'overview.jpg' : 'mobile-overview.jpg');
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
