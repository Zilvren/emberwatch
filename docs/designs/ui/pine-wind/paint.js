// Art registration in A01's native pixel coordinates, origin at the top left.
// Each module is a whole painting, or a complete isolated sprig in the atlas.
const pineArt = {
    width:1672,height:941,
    files:['distant-sky','forest-ridge','moonlit-meadow','ancient-pine','pine-sprays','fern-bank'],
    // atlas x,y,w,h, followed by the base of the twig inside that rectangle
    sprays:[
        [0,0,768,341,56,258], [768,0,768,341,29,99],
        [0,341,768,341,57,178], [768,341,768,341,29,141],
        [0,682,768,342,57,189], [768,682,768,342,36,183]
    ],
    // name, painting, connection point, horizontal span, clockwise degrees, phase
    // negative spans are west-facing twigs. Each is a separate PSD and engine layer.
    boughs:[
        ['西侧背光松针',4,306,218,218,-13,1.0],
        ['西侧垂枝',1,284,204,266,10,.4],
        ['西侧树隙',0,317,213,240,8,.7],
        ['西侧下梢',3,324,217,264,23,.2],
        ['西侧短枝',2,311,220,-120,-48,1.9],
        ['树冠左缘',4,349,57,216,7,1.36],
        ['树冠顶梢',2,682,86,258,-12,.58],
        ['树冠上缘',3,742,91,-190,17,1.73],
        ['中段浅枝',4,831,113,-144,-27,1.52],
        ['中段垂梢',1,777,102,240,17,1.23],
        ['中段上梢',0,841,118,277,-8,1.5],
        ['东侧月光',2,1070,173,320,-16,.65],
        ['东侧长枝',0,1122,195,309,6,.98],
        ['东侧下梢',1,1046,162,198,16,1.06],
        ['东侧斜梢',3,1186,180,188,10,.04],
        ['树根侧枝',3,170,345,194,8,.32]
    ]
};
if(typeof module!=='undefined')module.exports=pineArt;
