// Only archived alternatives need overrides. B comes from the actual camp prefab.
const campStudy={
    variants:{
        original:{name:'00　原版',plate:'old-camp'},
        passage:{name:'A　叠门',plate:'passage'},
        meridian:{name:'B　月轮'},
        court:{name:'C　引路',plate:'threshold-court'},
        night:{name:'B　夜景',night:true}
    },
    oldTags:{
        gate:[1223,402],bench:[361,373],keeper:[251,794],warehouse:[752,832],journal:[177,567]
    }
};
if(typeof module!=='undefined')module.exports=campStudy;
