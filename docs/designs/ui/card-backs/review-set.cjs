// A review set has its own media folder. The released build never loads this file.
const set=['curtains','imprints'].find(name=>process.argv.includes('--'+name));
module.exports={
    study:require('./'+(set||'study')+'.json'),
    media:set?set+'/':'',
    gallery:(set||'index')+'.html'
};
