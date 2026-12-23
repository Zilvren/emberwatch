// Only the entries below are overrides. All other cards use the actual game atlas.
const reviewSets = {
    '00': {'02':'B', B4:'A', '16':'00', '48':'00', '59':'00'},
    A: {'02':'B', B4:'A', '16':'A', '48':'A', '59':'A'},
    B: {'02':'B', B4:'A', '16':'B', '48':'B', '59':'B'},
    C: {'02':'B', B4:'A', '16':'C', '48':'C', '59':'C'},
    D: {'02':'B', B4:'A', '16':'D', '48':'D', '59':'D'},
    mix: {'02':'B', B4:'A', '16':'C', '48':'A', '59':'B'},
    alt: {'02':'A', B4:'B', '16':'D', '48':'D', '59':'D'}
};
if (typeof module !== 'undefined') module.exports=reviewSets;
