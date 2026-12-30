const path = require('node:path');
const root = process.env.INTENT_REVIEW === 'clash' ? path.join(__dirname, 'clash') : __dirname;
const file = (name) => path.join(root, name);
const study = require(file('study.json'));
module.exports = { root, file, study };
