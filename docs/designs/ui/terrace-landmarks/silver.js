// Small original two-tone marks. Everything below is authored in a 64-square design space.
const line = (d, width=3, color='#f4dfac') => '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round"/>';
const shape = (d, color) => '<path d="'+d+'" fill="'+color+'"/>';
const moon = '#fff3d0', ice = '#dceef1', cool = '#81a7bc', gold = '#d2a364', sea = '#7beddf';
const blade = shape('M4 3 L16 7 45 40 40 45 7 16Z',ice)+shape('M4 3 L43 42 40 45 7 16Z',cool)+
    line('M44 44 57 57',5,gold)+line('M33 49 49 33',4,moon)+line('M55 59 59 55',4,moon);
const marks={
    monster:'<g transform="translate(64 0) scale(-1 1)">'+blade+'</g>'+blade,
    hero:line('M22 8A26 26 0 1 0 42 8',2.8,moon)+
        shape('M32 2 50 51 32 41 14 51Z',sea)+shape('M32 2V41L14 51Z','#e6ffff'),
    elite:shape('M3 5 23 19 32 13 41 19 61 5 56 30 49 35 47 48 32 61 17 48 15 35 8 30Z','#b54446')+
        line('M3 5 11 26 25 33 M61 5 53 26 39 33 M18 46 32 58 46 46',4,'#ffbe8c')+
        shape('M14 30 28 36 28 42 20 39Z M50 30 36 36 36 42 44 39Z',moon),
    boss:shape('M4 13 19 24 32 4 45 24 60 13 55 35 43 51 32 60 21 51 9 35Z','#223348')+
        line('M6 15 20 26 32 5 44 26 58 15 54 32 45 40 43 50 32 59 21 50 19 40 10 32Z',3.7,moon)+
        shape('M13 27 32 34 51 27 37 40 32 53 27 40Z',gold)+shape('M32 15 36 23 32 29 28 23Z',moon),
    chest:shape('M6 51V24 Q6 13 17 13H47 Q58 13 58 24V51Z','#654632')+
        line('M6 51V24 Q6 13 17 13H47 Q58 13 58 24V51ZM6 30H58 M18 13V51M46 13V51',3.5,'#f7d396')+
        shape('M25 27H39V37L32 42 25 37Z',moon),
    campfire:shape('M30 1 C30 18 50 16 43 31 Q49 29 50 21 C65 55 21 58 13 42 Q7 33 16 22 L20 31 Q30 17 30 1Z','#ff9554')+
        shape('M32 20C37 31 46 40 32 47 Q19 42 32 20Z',moon)+line('M9 50 54 60M10 60 55 50',4,'#eaba7a'),
    unknown:shape('M32 2 60 32 32 62 4 32Z','#203241')+
        line('M5 32 32 3 59 32 32 61Z',3,moon)+line('M23 25 C23 13 42 14 41 25 Q41 30 33 34 L32 38 M32 46V47',5.3,'#fff7da'),
    rift:shape('M32 1 47 29 32 63 17 29Z',sea)+shape('M32 1 32 46 21 29Z','#e0ffff')+
        line('M14 19 8 30 16 44 M50 19 56 30 48 44',2.3,sea),
    gate:line('M17 30V20 A15 15 0 0 1 47 20 V30',5,moon)+
        shape('M9 27H55V57H9Z','#f4d392')+shape('M32 32A6 6 0 0 0 29 43L27 51H37L35 43A6 6 0 0 0 32 32','#203144')
};
function silverImage(role) {
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 64 64">'+marks[role]+'</svg>');
}
