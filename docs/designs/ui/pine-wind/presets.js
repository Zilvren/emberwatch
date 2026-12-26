// Shared A01 art coordinates. Each subsequent study adds to the previous one.
const groveLooks = {
    still: { title:'00　原画' },
    quiet: { title:'A　静谧月夜', light:.143, mist:.19, glint:.38, motes:24, sway:0, grass:0, gust:0, leaves:0, wake:0 },
    breeze:{ title:'B　林间微风', light:.194, mist:.24, glint:.38, motes:32, sway:1, grass:.78, gust:.24, leaves:3, wake:0 },
    living:{ title:'C　活动的森林', light:.237, mist:.28, glint:.38, motes:39, sway:1.38, grass:1.14, gust:1, leaves:6, wake:1 }
};
const groveLayout = {
    width:1672,height:941,
    // Ground brush groups, from far grass to the reeds nearest the camera.
    // left, right, baseline, vertical scatter, height, density
    beds:[
        [475,828,515,15,6,22],[590,1000,589,26,10,40],[955,1340,635,28,12,34],
        [1104,1590,558,21,9,33],[447,794,651,43,16,21],[802,1450,684,36,18,31],
        [517,1218,764,43,35,38],[1242,1480,688,26,24,17]
    ],
    // Branch tips at different heights shed leaves at different intervals.
    // tip x/y, duration, horizontal travel, size, release, repeat
    fall:[
        [489,257,6.3,206,17,.65,12.6],[1236,198,6.1,189,16,5.1,13.9],
        [863,183,6.6,217,13,9.55,14.4],[455,216,5.9,326,19,2.6,11.7],
        [1148,236,5.5,211,9,1.3,10.4],[533,293,6.0,295,11,6.7,12.3]
    ],
    stars:[[497,140],[528,133],[536,167],[592,189],[566,230],[608,241],[583,288],[482,119],[628,185],[666,92],[583,208]]
};
