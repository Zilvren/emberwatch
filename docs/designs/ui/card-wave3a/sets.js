// Wave 3A review sets (B3, 01, 03, 04 ready; 05 & 19 awaiting image quota reset and stay on live 00 atlas).
const reviewSets = {
    '00': {},
    A: { B3: 'A', '01': 'A', '03': 'A', '04': 'A' },
    B: { B3: 'B', '01': 'B', '03': 'B', '04': 'B' },
    rec: { B3: 'A', '01': 'B', '03': 'A', '04': 'A' },
};
if (typeof module !== 'undefined') module.exports = reviewSets;
