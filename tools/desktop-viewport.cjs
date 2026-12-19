'use strict';
// Pink 4's web-desktop hook hardcodes a subframe. Keep the design resolution
// and let the native window listeners see the whole browser, including side margins.
const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname, '../build/web-desktop/src/settings.json');
const config = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!config.screen?.designResolution || typeof config.screen.exactFitScreen !== 'boolean') {
    throw new Error('不能识别此版本的桌面屏幕配置，请先检查 Pink 的导出格式。');
}
if (!config.screen.exactFitScreen) {
    config.screen.exactFitScreen = true;
    fs.writeFileSync(file, JSON.stringify(config));
}
console.log('Web Desktop viewport follows browser bounds.');
