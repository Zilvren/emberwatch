const path = require('node:path');
const original = require('./study.json');
const edition = process.env.VICTORY_REVIEW;
const focus = ['focus', 'contrast'].includes(edition);
const root = focus || edition === 'claim' ? path.join(__dirname, edition) : __dirname;
const file = (name) => path.join(root, name);
const study = edition === 'claim' ? require(file('study.json')) : { ...original };
if (focus) {
    const settings = require(file('study.json'));
    Object.assign(study, settings);
    study.options = Object.fromEntries(
        Object.entries(settings.options).map(([id, values]) => [
            id,
            { ...original.options.A, ...values, blur: values.blur ?? 0 },
        ])
    );
}
module.exports = { root, file, study };
