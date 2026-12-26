// Source rectangles in the original transparent paintings. Files stay under output/.
const actionSheets = {
    stairwell: {
        title:'A　石阶', draw:[90,75,408,596], discard:[577,75,408,596],
        energy:[1062,106,383,520], turn:[182,737,1176,206]
    },
    threshold: {
        title:'B　林门', draw:[88,71,412,605], discard:[573,71,421,605],
        energy:[1060,103,391,527], turn:[177,735,1184,211]
    },
    lakeside: {
        title:'C　湖月', draw:[42,43,447,651], discard:[548,43,458,651],
        energy:[1052,87,447,564], turn:[122,739,1291,221]
    }
};
if (typeof module !== 'undefined') module.exports = actionSheets;
